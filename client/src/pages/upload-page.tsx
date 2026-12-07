import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactElement } from "react";
import { ApiError } from "../api/http";
import { useCatalog, useCatalogBranch, useUploadWeekly } from "../api/hooks";
import { Banner } from "../components/ui/banner";
import { Button } from "../components/ui/button";
import { Card, CardBody, CardHeader } from "../components/ui/card";
import { FileField } from "../components/ui/file-field";
import { PageShell } from "../components/ui/page-shell";
import { SectionHeading } from "../components/ui/section-heading";
import { Select } from "../components/ui/select";
import type { IngestSuccess } from "../types/upload";
import {
  buildWeeklyUpload,
  fileErrorLine,
  readUploadErrorDetails,
  slotErrorsFromFileErrors,
  type FridgeSlotErrors,
  type FridgeSlotState,
} from "./upload-form";

/**
 * Per-location weekly upload. Catalog loads bakeries first; choosing a city
 * fetches that bakery's fridge names and logger ids. Empty fridge slots are skipped.
 */
export function UploadPage(): ReactElement {
  const queryClient = useQueryClient();
  const catalog = useCatalog();
  const upload = useUploadWeekly();

  const [branch, setBranch] = useState("");
  const [slots, setSlots] = useState<Record<string, FridgeSlotState>>({});
  const [slotErrors, setSlotErrors] = useState<
    Readonly<Record<string, FridgeSlotErrors>>
  >({});
  const [formError, setFormError] = useState<string | undefined>();
  const [success, setSuccess] = useState<IngestSuccess | undefined>();
  const [fileEpoch, setFileEpoch] = useState(0);

  const options = useCatalogBranch(branch);

  function patchSlot(fridge: string, patch: Partial<FridgeSlotState>): void {
    setSlots((current) => {
      const previous = current[fridge] ?? { loggerId: "", file: undefined };
      return { ...current, [fridge]: { ...previous, ...patch } };
    });
  }

  function onBranchChange(next: string): void {
    setBranch(next);
    setSlots({});
    setSlotErrors({});
    setFormError(undefined);
    setSuccess(undefined);
    setFileEpoch((epoch) => epoch + 1);
    upload.reset();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSuccess(undefined);
    upload.reset();

    const fridgeNames = options.data?.fridgeNames ?? [];
    const built = buildWeeklyUpload(branch, fridgeNames, slots);
    if (!built.ok) {
      setFormError(built.formError);
      setSlotErrors(built.slotErrors);
      return;
    }

    setFormError(undefined);
    setSlotErrors({});

    try {
      const result = await upload.mutateAsync(built.input);
      await queryClient.invalidateQueries({ queryKey: ["fridges"] });
      await queryClient.invalidateQueries({ queryKey: ["fridge"] });
      setSuccess(result);
      setSlots({});
      setFileEpoch((epoch) => epoch + 1);
    } catch (error: unknown) {
      const details =
        error instanceof ApiError ? readUploadErrorDetails(error.details) : {};
      setFormError(submitErrorMessage(error));
      if (details.fileErrors !== undefined && details.fileErrors.length > 0) {
        setSlotErrors(slotErrorsFromFileErrors(details.fileErrors));
      }
    }
  }

  const fridgeNames = options.data?.fridgeNames ?? [];
  const loggerIds = options.data?.loggerIds ?? [];
  const submitBusy = upload.isPending;
  const errorDetails =
    upload.error !== null ? readUploadErrorDetails(upload.error.details) : {};
  const missingAssignments = errorDetails.missingAssignments ?? [];
  const fileErrors = errorDetails.fileErrors ?? [];

  return (
    <PageShell title="Weekly upload">
      <SectionHeading
        title="One bakery at a time"
        subtitle="Pick a city, then a logger and file per fridge. Empty slots are skipped."
      />

      {catalog.isError ? (
        <Banner
          tone="error"
          className="mt-4"
          action={
            <Button variant="secondary" onClick={() => void catalog.refetch()}>
              Retry
            </Button>
          }
        >
          Could not load bakeries. {catalog.error.message}
        </Banner>
      ) : null}

      {catalog.isPending && catalog.data === undefined ? (
        <p className="mt-4 text-sm text-muted">Loading bakeries…</p>
      ) : null}

      {catalog.data !== undefined ? (
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={(event) => void onSubmit(event)}
        >
          <Select
            label="Bakery"
            value={branch}
            disabled={submitBusy}
            onChange={(event) => onBranchChange(event.target.value)}
          >
            <option value="">Choose a bakery</option>
            {catalog.data.branches.map((row) => (
              <option key={row.name} value={row.name}>
                {row.name}
              </option>
            ))}
          </Select>

          {branch.length > 0 && options.isError ? (
            <Banner
              tone="error"
              action={
                <Button
                  variant="secondary"
                  onClick={() => void options.refetch()}
                >
                  Retry
                </Button>
              }
            >
              Could not load fridges and loggers for {branch}.{" "}
              {options.error.message}
            </Banner>
          ) : null}

          {branch.length > 0 &&
          options.isPending &&
          options.data === undefined ? (
            <p className="text-sm text-muted">Loading fridges and loggers…</p>
          ) : null}

          {options.data !== undefined ? (
            <div
              key={`${options.data.name}-${fileEpoch}`}
              className="flex flex-col gap-3"
            >
              <p className="text-sm text-muted">
                Loggers listed here stay at {options.data.name}. Choose the
                fridge each unit sat in this week if it moved cabinets.
              </p>
              {fridgeNames.map((fridge) => {
                const slot = slots[fridge] ?? {
                  loggerId: "",
                  file: undefined,
                };
                const errors = slotErrors[fridge];
                return (
                  <Card key={fridge}>
                    <CardHeader>
                      <p className="font-medium">{fridge}</p>
                    </CardHeader>
                    <CardBody className="flex flex-col gap-3">
                      <Select
                        id={`logger-${fridge}`}
                        label="Logger"
                        value={slot.loggerId}
                        disabled={submitBusy}
                        error={errors?.logger}
                        onChange={(event) =>
                          patchSlot(fridge, { loggerId: event.target.value })
                        }
                      >
                        <option value="">Choose a logger</option>
                        {loggerIds.map((loggerId) => (
                          <option key={loggerId} value={loggerId}>
                            {loggerId}
                          </option>
                        ))}
                      </Select>
                      <FileField
                        id={`file-${fridge}`}
                        label="Logger file"
                        hint="CSV or Excel, max 10MB. Optional if this fridge had no dump."
                        error={errors?.file}
                        disabled={submitBusy}
                        onChange={(event) =>
                          patchSlot(fridge, {
                            file: event.target.files?.[0],
                          })
                        }
                      />
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          ) : null}

          {formError !== undefined ? (
            <Banner tone="error">
              <p>{formError}</p>
              {fileErrors.length > 1 ? (
                <ul className="mt-2 list-disc ps-5">
                  {fileErrors.map((error) => (
                    <li key={`${error.filename}-${error.loggerId ?? ""}`}>
                      {fileErrorLine(error)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {missingAssignments.length > 0 ? (
                <p className="mt-1">
                  Still need fridge and logger: {missingAssignments.join(", ")}
                </p>
              ) : null}
            </Banner>
          ) : null}

          {success !== undefined ? (
            <Banner tone="success">
              Stored {success.inserted} new reading
              {success.inserted === 1 ? "" : "s"}. Skipped{" "}
              {success.skippedDuplicates} duplicate
              {success.skippedDuplicates === 1 ? "" : "s"}. Pick another bakery
              or attach more files for this one.
            </Banner>
          ) : null}

          <Button
            type="submit"
            disabled={
              submitBusy ||
              catalog.data.branches.length === 0 ||
              options.data === undefined
            }
            aria-busy={submitBusy}
          >
            {submitBusy ? "Uploading…" : "Upload week"}
          </Button>
        </form>
      ) : null}
    </PageShell>
  );
}

/**
 * @param error - Mutation failure
 */
function submitErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Upload failed";
}

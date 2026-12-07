import type { ReactElement } from "react";
import { FileField } from "../components/ui/file-field";
import { PageShell } from "../components/ui/page-shell";
import { SectionHeading } from "../components/ui/section-heading";
import { Select } from "../components/ui/select";

/**
 * Weekly upload placeholder. Wizard state and submit land in a later PR.
 */
export function UploadPage(): ReactElement {
  return (
    <PageShell title="Weekly upload">
      <SectionHeading
        title="One bakery at a time"
        subtitle="Pick a city, then attach logger files. Empty slots are skipped."
      />
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={(event) => event.preventDefault()}
      >
        <Select label="Bakery" disabled defaultValue="">
          <option value="">Catalog loads in a later step</option>
        </Select>
        <FileField
          label="Example logger slot"
          hint="CSV or Excel, max 10MB. Optional per fridge."
          disabled
        />
      </form>
    </PageShell>
  );
}

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FridgeStatus } from "../../types/fridge";
import { StatusBadge } from "./status-badge";

const CASES: readonly { status: FridgeStatus; label: string }[] = [
  { status: "critical", label: "Sustained" },
  { status: "warning", label: "Gap / ERR" },
  { status: "info", label: "Door-open" },
  { status: "ok", label: "No Incidents" },
];

describe("StatusBadge", () => {
  it.each(CASES)("renders $label for $status", ({ status, label }) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

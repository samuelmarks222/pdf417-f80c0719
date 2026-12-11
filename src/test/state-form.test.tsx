import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StateForm } from "@/components/StateForm";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_AAMVA_DATA } from "@/lib/aamvaData";

describe("Kentucky expiry date input", () => {
  it("allows a manually entered expiry date to replace the calculated value", () => {
    const onChange = vi.fn();
    const data = {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "KY",
      revisionId: "KY_2018",
      dateOfBirth: "04301992",
      issueDate: "03162023",
      expirationDate: "05302027",
    };

    const { rerender } = render(
      <TooltipProvider>
        <StateForm data={data} onChange={onChange} />
      </TooltipProvider>,
    );
    const expiryInput = screen.getByDisplayValue("05302027");

    fireEvent.change(expiryInput, { target: { value: "06012028" } });

    expect(onChange).toHaveBeenLastCalledWith({
      ...data,
      expirationDate: "06012028",
    });

    rerender(
      <TooltipProvider>
        <StateForm data={{ ...data, expirationDate: "06012028" }} onChange={onChange} />
      </TooltipProvider>,
    );
    expect(screen.getByDisplayValue("06012028")).toBeTruthy();
  });
});

describe("Illinois dependent identifiers", () => {
  it("clears the ICN when the DL number changes", () => {
    const onChange = vi.fn();
    const data = {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "IL",
      revisionId: "IL",
      licenseNumber: "D12345678901",
      inventoryControlNumber: "D12345678901IL09TL01",
    };

    render(
      <TooltipProvider>
        <StateForm data={data} onChange={onChange} />
      </TooltipProvider>,
    );

    fireEvent.change(screen.getByDisplayValue("D12345678901"), { target: { value: "D12345678902" } });

    expect(onChange).toHaveBeenLastCalledWith({
      ...data,
      licenseNumber: "D12345678902",
      inventoryControlNumber: "",
    });
  });
});

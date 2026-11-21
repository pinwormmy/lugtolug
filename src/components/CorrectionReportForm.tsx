import type { ComponentProps } from "react";
import { useState } from "react";
import type { WatchWithSources } from "@/types";
import { useSubmissionForm } from "@/hooks/useSubmissionForm";
import { REQUIRED_NUMBER_INPUTS, REQUIRED_SUBMISSION_FIELDS } from "@/lib/submissionFields";
import { formatMm, getWatchHref } from "@/lib/watch";

interface Props {
  watch: WatchWithSources;
}

function displayMm(value: number | null | undefined): string {
  return value == null ? "Not provided" : formatMm(value);
}

function numberValue(value: number | null | undefined): string {
  return value == null ? "" : String(value);
}

function correctionDimensionLabel(label: string): string {
  return `Correct ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

export default function CorrectionReportForm({ watch }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const { state, message, errors, submit, showSuccess } = useSubmissionForm("Report failed.");

  const onSubmit: ComponentProps<"form">["onSubmit"] = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const issueType = String(formData.get("issueType") ?? "").trim();
    const issueDetails = String(formData.get("issueDetails") ?? "").trim();
    formData.set(
      "privateComment",
      [`Correction report: ${issueType || "Wrong data"}`, issueDetails].filter(Boolean).join("\n\n")
    );

    if (await submit(formData)) {
      form.reset();
      showSuccess("Thanks. The report was sent for operator review.");
    }
  };

  if (!isOpen) {
    return (
      <div className="panel">
        <h2>Found wrong data?</h2>
        <p className="small">Send a correction report for operator review.</p>
        <button className="button secondary" type="button" onClick={() => setIsOpen(true)} style={{ marginTop: "14px" }}>
          Report wrong data
        </button>
      </div>
    );
  }

  return (
    <form className="panel form-grid correction-form" onSubmit={onSubmit}>
      <input type="hidden" name="submissionType" value="correction" />
      <input type="hidden" name="reportedWatchId" value={watch.id} />
      <input type="hidden" name="reportedWatchPath" value={getWatchHref(watch)} />
      <input type="hidden" name="brand" value={watch.brand} />
      <input type="hidden" name="model" value={watch.model} />
      <input type="hidden" name="reference" value={watch.reference} />
      <input type="hidden" name="sourceUrl" value={watch.sources[0]?.sourceUrl ?? ""} />

      <div className="form-field full">
        <h2>Report wrong data</h2>
        <p className="small">Current values: lug-to-lug {displayMm(watch.lugToLugMm)}, case {displayMm(watch.caseMm)}, thickness {displayMm(watch.thicknessMm)}, lug width {displayMm(watch.lugWidthMm)}</p>
        <button className="button secondary" type="button" onClick={() => setIsOpen(false)} style={{ marginTop: "14px" }}>
          Hide form
        </button>
      </div>

      <div className="form-field full">
        <label htmlFor="issueType">What looks wrong?</label>
        <select className="select" id="issueType" name="issueType" defaultValue="Dimension is wrong">
          <option>Dimension is wrong</option>
          <option>Reference or model is wrong</option>
          <option>Source is unreliable</option>
          <option>Duplicate or mismatched watch</option>
          <option>Other</option>
        </select>
      </div>

      {REQUIRED_NUMBER_INPUTS.map((field) => (
        <div className="form-field" key={field.name}>
          <label htmlFor={field.name}>{correctionDimensionLabel(field.label)}</label>
          <input
            aria-invalid={errors[field.name] ? true : undefined}
            autoComplete="off"
            className="input"
            defaultValue={numberValue(watch[field.name])}
            id={field.name}
            inputMode="decimal"
            name={field.name}
            pattern="[0-9]+([.,][0-9]+)?"
            required={REQUIRED_SUBMISSION_FIELDS.has(field.name)}
            title={`Enter a number in mm between ${field.min} and ${field.max} (e.g. 46.5 or 12.65)`}
            type="text"
          />
          {errors[field.name] && <p className="error">{errors[field.name]}</p>}
        </div>
      ))}

      <div className="form-field full">
        <label htmlFor="issueDetails">Details, optional</label>
        <textarea className="textarea" id="issueDetails" maxLength={900} name="issueDetails" placeholder="Add a source, measurement note, or what should be corrected." />
        {errors.privateComment && <p className="error">{errors.privateComment}</p>}
      </div>

      <div className="form-field full">
        <label htmlFor="contactEmail">Email for follow-up, optional</label>
        <input className="input" id="contactEmail" maxLength={320} name="contactEmail" type="email" />
        {errors.contactEmail && <p className="error">{errors.contactEmail}</p>}
      </div>

      <div className="form-field full">
        <button className="button accent" type="submit" disabled={state === "submitting"}>
          {state === "submitting" ? "Sending..." : "Send report"}
        </button>
        {message && <p className={state === "error" ? "error" : "notice"}>{message}</p>}
      </div>
    </form>
  );
}

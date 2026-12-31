import { useIndia } from "@/i18n/copy";
export function UploadProgress({
  value,
  cancel,
}: {
  value?: number;
  cancel: () => void;
}) {
  const { hindi } = useIndia();
  if (value === undefined) return null;
  return (
    <div className="grid gap-2 py-2 text-sm">
      <label className="grid gap-1">
        <span role="status">
          {value === 100
            ? hindi
              ? "फ़ाइल की जाँच हो रही है…"
              : "Verifying and processing file…"
            : (hindi ? "अपलोड" : "Uploading") + " · " + value + "%"}
        </span>
        <progress
          max={100}
          value={value === 100 ? undefined : value}
          className="w-full accent-primary"
        />
      </label>
      {value < 100 && (
        <button
          type="button"
          className="justify-self-start min-h-11 underline"
          onClick={cancel}
        >
          {hindi ? "अपलोड रद्द करें" : "Cancel upload"}
        </button>
      )}
    </div>
  );
}

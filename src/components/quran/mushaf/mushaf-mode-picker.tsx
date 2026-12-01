"use client";

type MushafModeOption = {
  id: string;
  label: string;
};

type MushafModePickerProps = {
  modes: readonly MushafModeOption[];
  getImage: (modeId: string) => string;
  selectedMode: string;
  onSelect: (modeId: string) => void;
};

export function MushafModePicker({
  modes,
  getImage,
  selectedMode,
  onSelect,
}: MushafModePickerProps) {
  return (
    <div
      className="grid justify-center"
      style={{
        gridTemplateColumns: "repeat(auto-fit, 64px)",
        gap: "4px",
        justifyContent: "center",
      }}
      role="menu"
      aria-label="أنشطة القرآن"
    >
      {modes
        .slice(0, 12)
        .filter(
          (mode) =>
            mode.id !== "tarteel1" &&
            mode.id !== "tarteel2"
        )
        .map((mode) => (
          <button
            key={mode.id}
            type="button"
            role="menuitemradio"
            aria-label={mode.label}
            title={mode.label}
            aria-checked={selectedMode === mode.id}
            className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--jannah-green)]"
            style={{
              width: 64,
              height: 60,
              minWidth: 64,
              minHeight: 60,
              padding: 0,
              border: 0,
              borderRadius: 4,
              background: "transparent",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              outline: selectedMode === mode.id
                ? "2px solid var(--jannah-green)"
                : "none",
            }}
            onClick={() => onSelect(mode.id)}
          >
            <img
              src={getImage(mode.id)}
              alt=""
              aria-hidden="true"
              width={40}
              height={40}
              style={{
                width: 40,
                height: 40,
                objectFit: "contain",
              }}
            />
            <span
              className="block text-center text-[10px] leading-3 whitespace-nowrap"
              dir="auto"
            >
              {mode.label}
            </span>
          </button>
        ))}
    </div>
  );
}

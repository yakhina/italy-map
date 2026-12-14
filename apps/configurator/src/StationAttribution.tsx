import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type StationAttributionProps = {
  attribution?: string;
  stationLabel?: string;
};

type TooltipPosition = {
  top: number;
  left: number;
};

const TOOLTIP_GAP = 6;
const TOOLTIP_VIEWPORT_MARGIN = 12;

export function StationAttribution({ attribution, stationLabel }: StationAttributionProps) {
  const text = attribution?.trim();
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition | null>(null);

  function cancelClose() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function closeTooltip() {
    cancelClose();
    setIsOpen(false);
    setPosition(null);
  }

  function scheduleClose() {
    cancelClose();
    closeTimerRef.current = window.setTimeout(closeTooltip, 140);
  }

  useLayoutEffect(() => {
    if (!isOpen || !text) return;

    function updatePosition() {
      const trigger = triggerRef.current;
      const tooltip = tooltipRef.current;
      if (!trigger || !tooltip) return;

      const triggerRect = trigger.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const maxLeft = window.innerWidth - tooltipRect.width - TOOLTIP_VIEWPORT_MARGIN;
      const left = Math.max(
        TOOLTIP_VIEWPORT_MARGIN,
        Math.min(triggerRect.right - tooltipRect.width, maxLeft),
      );
      const below = triggerRect.bottom + TOOLTIP_GAP;
      const top = below + tooltipRect.height <= window.innerHeight - TOOLTIP_VIEWPORT_MARGIN
        ? below
        : Math.max(TOOLTIP_VIEWPORT_MARGIN, triggerRect.top - tooltipRect.height - TOOLTIP_GAP);

      setPosition({ top, left });
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, text]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);

  if (!text) return null;

  return (
    <>
      <span className="station-card__attribution-control">
        <button
          ref={triggerRef}
          className="station-card__attribution-button"
          type="button"
          aria-label={stationLabel ? `Photo attribution for ${stationLabel}` : "Photo attribution"}
          aria-describedby={isOpen ? tooltipId : undefined}
          onMouseEnter={() => {
            cancelClose();
            setIsOpen(true);
          }}
          onMouseLeave={scheduleClose}
          onFocus={() => {
            cancelClose();
            setIsOpen(true);
          }}
          onBlur={closeTooltip}
          onClick={() => {
            cancelClose();
            setIsOpen(true);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5m0-8h.01" />
          </svg>
        </button>
      </span>
      {isOpen && createPortal(
        <div
          ref={tooltipRef}
          className="station-card__attribution-tooltip"
          id={tooltipId}
          role="tooltip"
          style={{
            top: position?.top ?? 0,
            left: position?.left ?? 0,
            visibility: position ? "visible" : "hidden",
          }}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
        >
          {text}
        </div>,
        document.body,
      )}
    </>
  );
}

import { useEffect, useId, useRef, useState } from "react";
import caratDown from "../assets/carat-down-40px-black.svg";
import checkmark from "../assets/check-40px-black.svg";

/* 
 * Renders a custom dropdown for a form field. Parameters are outlined below.
 * label: The name used for accessibility tagging.
 * options: Available choices shaped like {value, label}.
 * value: The current user's selection(s). String for single-select, array of strings for multi-select.
 * onChange: Ensures that inputs are updated correctly to send to the backend.
 * placeholder: Text placeholder when there are no selections made.
 * multiple: Controls the ability to choose multiple options in a dropdown.
 * fieldLabel: Visible text for the dropdown.
*/
export default function CustomDropdown({ label, options, value, onChange, placeholder, multiple = false, fieldLabel }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const listboxId = useId();
  // Normalize user selections to always treat them as arrays
  const selectedValues = multiple ? value : [value];
  // Get the display text for the selected options (necessary for organizations in case IDs are read)
  const selectedLabels = options
    .filter((option) => selectedValues.includes(option.value))
    .map((option) => option.label);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!dropdownRef.current?.contains(event.target)) {setOpen(false);}
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  useEffect(() => {
    if (!open || options.length === 0) { return; }
    const nextIndex = Math.min(activeIndex, options.length - 1);
    optionRefs.current[nextIndex]?.focus();
  }, [open, activeIndex, options.length]);

  function moveActiveOption(nextIndex) {
    const boundedIndex = (nextIndex + options.length) % options.length;
    setActiveIndex(boundedIndex);
    optionRefs.current[boundedIndex]?.focus();
  }

  function handleTriggerKeyDown(event) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (options.length === 0) { return; }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        const selectedIndex = options.findIndex((option) => selectedValues.includes(option.value));
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
      }
      setOpen(true);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) { setActiveIndex(options.length - 1); }
      setOpen(true);
    }
  }

  function handleOptionKeyDown(event, index) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActiveOption(index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActiveOption(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveActiveOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveActiveOption(options.length - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  function selectOption(optionValue) {
    if (multiple) {
      onChange(value.includes(optionValue)
        ? value.filter((item) => item !== optionValue)
        : [...value, optionValue]);
    } else {
      onChange(optionValue);
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="feature-copy text-(--soft-black)">{fieldLabel}</p>
      <div ref={dropdownRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-label={`${label}: ${selectedLabels.join(", ") || placeholder}`}
          aria-haspopup="listbox"
          aria-controls={listboxId}
          aria-expanded={open}
          onClick={() => {
            if (!open) {
              const selectedIndex = options.findIndex((option) => selectedValues.includes(option.value));
              setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
            }
            setOpen((current) => !current);
          }}
          onKeyDown={handleTriggerKeyDown}
          className="flex w-full items-center justify-between rounded-2xl bg-(--paper) px-4 py-3 body-copy inset-shadow-sm shadow-md"
        >
          <span className={selectedLabels.length ? "" : "text-(--soft-black)/50"}>
            {selectedLabels.length ? selectedLabels.join(", ") : placeholder}
          </span>
          <img
            src={caratDown}
            alt=""
            aria-hidden="true"
            className={`size-6 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open && (
          <div
            id={listboxId}
            role="listbox"
            aria-label={label}
            aria-multiselectable={multiple || undefined}
            className="absolute z-20 mt-2 max-h-60 w-full overflow-scroll rounded-2xl bg-(--paper) p-2 shadow-md"
          >
            {options.map((option, index) => {
              const selected = selectedValues.includes(option.value);
              return (
                <button
                  key={option.value}
                  ref={(node) => { optionRefs.current[index] = node; }}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  tabIndex={index === activeIndex ? 0 : -1}
                  onFocus={() => setActiveIndex(index)}
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                  onClick={() => selectOption(option.value)}
                  className="flex w-full items-center justify-between rounded-xl px-4 py-2 body-copy text-left hover:bg-(--parchment) focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
                >
                  {option.label}
                  {selected && <img src={checkmark} alt="" aria-hidden="true" className="size-6" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

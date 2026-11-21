import React, { useCallback, useRef, useState } from "react";
import "../../components/molecules/PopUp/PopUp.scss";

interface ConfirmOptions {
  title: string;
  message: string;
  yesText?: string;
  noText?: string;
  // Red, as for deleting, instead of the default green.
  danger?: boolean;
}

// The app's PopUp is driven through redux with a fixed set of named actions,
// which suits "reload" or "go home" but not "and then copy this option".
// This shows the same popup, and hands the answer back to the caller:
//
//   const [confirmDialog, confirm] = useConfirm();
//   if (await confirm({ title, message })) { ... }
//   ...
//   return <>{confirmDialog}...</>;
export const useConfirm = (): [
  JSX.Element | null,
  (options: ConfirmOptions) => Promise<boolean>
] => {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolveRef = useRef<((answer: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    // A dialog that is still open counts as answered "no".
    resolveRef.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const answer = (value: boolean) => {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setOptions(null);
  };

  const dialog =
    options === null ? null : (
      <div className="PopUpOverlay" onClick={() => answer(false)}>
        <div
          className={"PopUp " + (options.danger ? "RedPopUp" : "GreenPopUp")}
          role="dialog"
          aria-modal="true"
          aria-labelledby="BabyConfirmTitle"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="PopUpTitle">
            <h4 id="BabyConfirmTitle">{options.title}</h4>
          </div>
          <div className="PopUpText">
            <p>{options.message}</p>
          </div>
          <div className="PopUpButtons">
            <button autoFocus onClick={() => answer(true)}>
              {options.yesText ?? "Yes"}
            </button>
            <button onClick={() => answer(false)}>
              {options.noText ?? "No"}
            </button>
          </div>
        </div>
      </div>
    );

  return [dialog, confirm];
};

export default useConfirm;

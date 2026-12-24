import { ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Data, Draft, Entry } from "./model";
export type UI = {
  data: Data;
  now: number;
  date: string;
  money: (v: number) => string;
  open: (name: string, item?: Entry) => void;
  update: (data: Data) => void;
  add: (entry: Draft) => void;
  go: (name: string) => void;
};
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}

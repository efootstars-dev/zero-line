"use client";

import { useState } from "react";

export default function BrandLogo() {
  const [imgError, setImgError] = useState(false);

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {!imgError && (
        <span className="inline-flex h-8 items-center justify-center rounded-lg bg-white px-2.5 py-1 shadow-sm ring-1 ring-black/10">
          <img
            src="/Logo.png"
            alt="ZERO LINE"
            onError={() => setImgError(true)}
            className="h-full w-auto max-w-[110px] object-contain"
          />
        </span>
      )}
      <span className="font-mono text-xs font-semibold tracking-[0.22em] text-white uppercase">
        ZERO LINE
      </span>
    </span>
  );
}

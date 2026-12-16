"use client";

import { useState } from "react";

export default function BrandLogo() {
  const [imgError, setImgError] = useState(false);

  return (
    <span className="inline-flex items-center gap-2.5">
      {!imgError && (
        <img
          src="/Logo.png"
          alt="ZERO LINE Logo"
          onError={() => setImgError(true)}
          className="h-7 w-auto object-contain"
        />
      )}
      <span className="font-mono text-sm font-semibold tracking-[0.22em] text-gold uppercase">
        ZERO LINE
      </span>
    </span>
  );
}

export function BrandAccentBar({ className = "h-1.5" }: { className?: string }) {
  return (
    <div className={`grid w-full grid-cols-3 ${className}`} aria-hidden="true">
      <div className="bg-[#00C4B4]" />
      <div className="bg-[#F5A623]" />
      <div className="bg-[#FF5A4E]" />
    </div>
  );
}

interface CiprIconProps {
  className?: string;
}

export function CiprIcon({ className = 'h-3.5 w-3.5 shrink-0' }: CiprIconProps) {
  return (
    <img
      src="/cipr-logo.png"
      alt=""
      aria-hidden="true"
      className={`select-none object-contain ${className}`}
    />
  );
}

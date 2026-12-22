import { cn } from "@/lib/utils";

interface Props {
  fullName?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  size?: number;
  tone?: "green" | "navy" | "gray";
  className?: string;
}

const TONE_BG: Record<NonNullable<Props["tone"]>, string> = {
  green: "bg-brand/12 text-brand-ink",
  navy: "bg-ink/8 text-ink",
  gray: "bg-muted text-muted-foreground",
};

export function ProfileAvatar({
  fullName,
  email,
  avatarUrl,
  size = 36,
  tone = "green",
  className,
}: Props) {
  const initial = ((fullName?.trim() || email?.trim() || "?")[0] || "?").toUpperCase();
  const dim = `${size}px`;

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={fullName || email || ""}
        loading="lazy"
        className={cn("shrink-0 rounded-full object-cover", className)}
        style={{ width: dim, height: dim }}
      />
    );
  }

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        TONE_BG[tone],
        className
      )}
      style={{ width: dim, height: dim, fontSize: Math.round(size * 0.4) }}
    >
      {initial}
    </div>
  );
}

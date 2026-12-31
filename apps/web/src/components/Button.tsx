import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  // primary: 画面でいちばん押してほしいボタン（1画面に1つ）。secondary: それ以外
  variant?: "primary" | "secondary";
  // md: 画面の主な操作（高さ 48px）。sm: 上の帯など狭い場所（高さ 40px）
  size?: "md" | "sm";
};

const sizeClasses = {
  md: "min-h-12 px-6",
  sm: "min-h-10 px-3 text-sm",
};

const variantClasses = {
  primary: "bg-accent text-white hover:bg-accent-strong disabled:bg-neutral-400",
  secondary:
    "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100 disabled:text-neutral-400",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: Props) {
  return (
    <button
      // type を省くと submit になり、フォームの中で思わぬ送信が起きるので、既定を button にする
      type={type}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded font-semibold disabled:cursor-not-allowed ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    />
  );
}

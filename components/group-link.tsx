"use client";

import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes } from "react";
import { groupHref, useOptionalGroup } from "@/components/group-context";

type Props = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    children: React.ReactNode;
  };

export default function GroupLink({ href, ...props }: Props) {
  const group = useOptionalGroup();
  const resolved =
    typeof href === "string" ? groupHref(href, group) : href;
  return <Link href={resolved} {...props} />;
}

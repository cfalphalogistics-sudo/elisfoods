import Link from "next/link";

/** A link the owner typed in the admin: a shop page, or another website. */
export default function SiteLink({
  href,
  children,
  ...props
}: Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string }) {
  if (href.startsWith("/")) {
    return <Link href={href} {...props}>{children}</Link>;
  }
  const newTab = /^https?:/i.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return <a href={href} {...newTab} {...props}>{children}</a>;
}

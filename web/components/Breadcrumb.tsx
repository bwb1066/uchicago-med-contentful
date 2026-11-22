import Link from "next/link";

export default function Breadcrumb({ trail }: { trail: { label: string; href?: string }[] }) {
  return (
    <nav className="breadcrumb container" aria-label="Breadcrumb">
      <ol>
        <li><Link href="/">Home</Link></li>
        {trail.map((t) => <li key={t.label}>{t.href ? <Link href={t.href}>{t.label}</Link> : <span aria-current="page">{t.label}</span>}</li>)}
      </ol>
    </nav>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section"><div className="container" style={{ maxWidth: 720 }}>
      <h1>Page not found</h1>
      <p>This replica covers the homepage, Find a Doctor and Find a Location. Other pages live on the original site.</p>
      <p><Link className="btn" href="/">Go to the homepage</Link> <a className="btn btn-outline" href="https://www.uchicagomedicine.org">Visit uchicagomedicine.org</a></p>
    </div></section>
  );
}

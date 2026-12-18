import { Link } from "react-router-dom";
import { useSite } from "../contexts/SiteContext";
import { REDIRECTS } from "../data/redirects";

function resolvePath(path: string) {
  return REDIRECTS[path] || path;
}

export function Related({ paths }: { paths?: string[] }) {
  const { data } = useSite();
  const pages = (paths || [])
    .map((path) => data.pages.find((page) => page.path === resolvePath(path) || page.path === path))
    .filter(Boolean);

  if (pages.length === 0) return null;

  return (
    <aside className="site-section mx-auto w-full max-w-site px-4">
      <p className="kicker">Continue no portal</p>
      <h2 className="mt-2 font-serif text-3xl">Leia também</h2>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {pages.map((page) =>
          page ? (
            <Link
              key={page.path}
              to={page.path}
              className="rounded-2xl border border-burgundy/10 bg-white p-5 hover:shadow-card"
            >
              <h3 className="font-serif text-xl">{page.title}</h3>
              <p className="mt-2 text-sm text-stone">{page.intro}</p>
            </Link>
          ) : null,
        )}
      </div>
    </aside>
  );
}

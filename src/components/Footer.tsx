import { Link } from "react-router-dom";
import { useSite } from "../contexts/SiteContext";

export function Footer() {
  const { data, menusByLocation } = useSite();
  const general = data.general;
  const footerInstitutional = menusByLocation("footer_institutional");
  const footerLearn = menusByLocation("footer_learn");
  const footerLegal = menusByLocation("footer_legal");

  return (
    <footer className="w-full bg-white">
      <div className="w-full bg-white">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <img
              src={general.logo}
              alt={general.name}
              width={268}
              height={70}
              className="mb-4 h-12 w-auto max-w-[14rem] object-contain object-left sm:h-14"
              loading="lazy"
              decoding="async"
            />
            <h2 className="font-serif text-2xl leading-tight">{general.name}</h2>
            <p className="mt-3 max-w-md text-stone">{general.footerDescription}</p>
            <p className="mt-4 text-sm text-burgundy">{general.synod}</p>
            <p className="mt-3 text-sm text-stone">Mosteiro de São Basílio — {general.monasteryAddress}</p>
          </div>
          <div>
            <h3 className="font-serif text-2xl !font-bold text-burgundy">Igreja</h3>
            <ul className="mt-4 space-y-2">
              {footerInstitutional.map((link) => (
                <li key={link.id}>
                  <Link className="hover:text-burgundy" to={link.href}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-serif text-2xl !font-bold text-burgundy">Conhecer</h3>
            <ul className="mt-4 space-y-2">
              {footerLearn.map((link) => (
                <li key={link.id}>
                  <Link className="hover:text-burgundy" to={link.href}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-serif text-2xl !font-bold text-burgundy">Comunidades</h3>
            <ul className="mt-4 space-y-2">
              {data.communities.map((community) => (
                <li key={community.slug}>
                  <Link className="hover:text-burgundy" to={`/comunidades/${community.slug}`}>
                    {community.city || community.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link className="hover:text-burgundy" to="/contato">
                  Contato
                </Link>
              </li>
              <li>
                <Link className="hover:text-burgundy" to={general.supportCardButtonHref || "/doacoes"}>
                  {general.supportCardButtonLabel || "Apoie a Igreja"}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="w-full border-t border-burgundy/10">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-stone sm:flex-row">
          <p>
            © {general.year} {general.name} — {general.synod}
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-4">
            {footerLegal.map((link) => (
              <li key={link.id}>
                <Link className="hover:text-burgundy" to={link.href}>
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link className="text-xs text-stone/60 hover:text-burgundy" to="/admin">
                Painel Admin
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

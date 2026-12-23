import Link from "next/link";
import { Camera, Mail, MessageCircle, Music2, Phone } from "lucide-react";
import { SITE } from "../../config/site";
import { getT } from "../../i18n/server";
import { Logo } from "./Logo";

export async function Footer() {
  const { t } = await getT();
  const { contact, social } = SITE;
  const hasContact = contact.email || contact.phone || contact.whatsapp;
  return (
    <footer className="cz-footer">
      <div className="cz-container">
        <div className="cz-footer__grid">
          <div className="cz-stack--sm cz-stack">
            <Logo label="CASANIM" />
            <p className="cz-muted" style={{ maxWidth: "34ch" }}>
              {t("brand.tagline")}
            </p>
          </div>
          <div>
            <h4>{t("footer.explore")}</h4>
            <ul>
              <li><Link href="/pitches">{t("nav.pitches")}</Link></li>
              <li><Link href="/#how">{t("nav.howItWorks")}</Link></li>
              <li><Link href="/#trust">{t("footer.trust")}</Link></li>
              <li><Link href="/account/bookings">{t("nav.bookings")}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t("footer.help")}</h4>
            <ul>
              <li><Link href="/support">{t("nav.support")}</Link></li>
              <li><Link href="/#faq">{t("footer.faq")}</Link></li>
              <li><Link href="/legal/cancellation">{t("footer.cancellation")}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t("footer.contact")}</h4>
            {hasContact ? (
              <ul>
                {contact.email && (
                  <li>
                    <a href={`mailto:${contact.email}`}>
                      <Mail size={15} aria-hidden style={{ verticalAlign: -2 }} /> {contact.email}
                    </a>
                  </li>
                )}
                {contact.phone && (
                  <li>
                    <a href={`tel:${contact.phone.replace(/\s/g, "")}`} dir="ltr">
                      <Phone size={15} aria-hidden style={{ verticalAlign: -2 }} /> {contact.phone}
                    </a>
                  </li>
                )}
                {contact.whatsapp && (
                  <li>
                    <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`} rel="noopener noreferrer" target="_blank">
                      <MessageCircle size={15} aria-hidden style={{ verticalAlign: -2 }} /> WhatsApp
                    </a>
                  </li>
                )}
              </ul>
            ) : (
              <p className="cz-muted cz-small">
                {t("footer.noContact")} <Link href="/support">{t("nav.support")}</Link>
              </p>
            )}
          </div>
        </div>
        <div className="cz-footer__bottom">
          <div>
            <p>
              © {new Date().getFullYear()} CASANIM. {t("footer.rights")}
            </p>
            <p className="cz-muted cz-small">{t("brand.madeIn")}</p>
          </div>
          {(social.instagram || social.tiktok) && (
            <div className="cz-social" aria-label={t("footer.social")}>
              {social.instagram && (
                <a href={social.instagram} aria-label="Instagram" rel="noopener noreferrer" target="_blank">
                  <Camera aria-hidden />
                </a>
              )}
              {social.tiktok && (
                <a href={social.tiktok} aria-label="TikTok" rel="noopener noreferrer" target="_blank">
                  <Music2 aria-hidden />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}

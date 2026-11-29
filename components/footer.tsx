import { ShopHours } from "@/components/shop-hours"
import Link from "next/link"
import Image from "next/image"
import { GoogleReviewButton } from "@/components/google-review-button"
import { Facebook, Instagram, Star } from "lucide-react"
import {
  formatCityLine,
  formatStreetAddress,
  locationUrl,
  northLakeLocation,
  seasonalScheduleNotice,
  southLakeLocation,
} from "@/data/locations"
import { CookieSettingsButton } from "@/components/cookie-settings-button"
import FooterFittingButton from "@/components/footer-fitting-button"

export default function Footer() {
  return (
    <footer className="bg-secondary/60 py-12">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-10 gap-8">
          <div className="md:col-span-3 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative h-12 w-12 overflow-hidden">
                <Image
                  src="/images/logo-small.png"
                  alt="Olympic Bootworks Logo"
                  fill
                  sizes="48px"
                  className="object-contain"
                />
              </div>
              <h3 className="text-lg font-bold">Olympic Bootworks</h3>
            </div>
            <p className="text-muted-foreground text-sm">
              Lake Tahoe ski boots and custom boot fitting since 1994, plus Fantic e-bikes.
            </p>
            <p className="text-muted-foreground text-sm">{seasonalScheduleNotice.bannerSecondary}.</p>
            <FooterFittingButton />
            <div className="flex items-center space-x-4 mt-6">
              <Link
                href="https://www.facebook.com/olympicbootworks/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow us on Facebook"
                className="text-muted-foreground hover:text-primary transition-colors p-2 -m-2"
              >
                <Facebook className="h-6 w-6" />
              </Link>
              <Link
                href="https://www.instagram.com/olympicbootworks/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow us on Instagram"
                className="text-muted-foreground hover:text-primary transition-colors p-2 -m-2"
              >
                <Instagram className="h-6 w-6" />
              </Link>
              <Link
                href="https://www.yelp.com/biz/olympic-bootworks-squaw-valley"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Check us out on Yelp"
                className="text-muted-foreground hover:text-primary transition-colors p-2 -m-2"
              >
                <Star className="h-6 w-6" />
              </Link>
            </div>
          </div>

          <div className="md:col-span-2 space-y-4">
            <h3 className="text-lg font-bold">Quick Links</h3>
            <ul className="space-y-1">
              <li>
                <Link href="/" className="text-muted-foreground hover:text-primary text-sm inline-block py-1.5">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/boot-fitting" className="text-primary hover:text-primary font-semibold text-sm inline-block py-1.5">
                  Ski Boots &amp; Fitting
                </Link>
              </li>
              <li>
                <Link href="/e-bikes" className="text-muted-foreground hover:text-primary text-sm inline-block py-1.5">
                  Fantic E-Bikes
                </Link>
              </li>
              <li>
                <Link href="/about" className="text-muted-foreground hover:text-primary text-sm inline-block py-1.5">
                  About
                </Link>
              </li>
              <li>
                <Link href="/pros" className="text-muted-foreground hover:text-primary text-sm inline-block py-1.5">
                  Pros
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="text-muted-foreground hover:text-primary text-sm inline-block py-1.5">
                  Gallery
                </Link>
              </li>
              <li>
                <Link href="/testimonials" className="text-muted-foreground hover:text-primary text-sm inline-block py-1.5">
                  Testimonials
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-muted-foreground hover:text-primary text-sm inline-block py-1.5">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* North Lake Tahoe Location */}
          <div className="md:col-span-2 space-y-4">
            <h3 className="text-lg font-bold">{northLakeLocation.name}</h3>
            <div className="space-y-2">
              <p className="text-sm font-medium text-primary">Flagship Store</p>
              <p className="text-sm text-muted-foreground">{formatStreetAddress(northLakeLocation.address)}</p>
              <p className="text-sm text-muted-foreground">{formatCityLine(northLakeLocation.address)}</p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Call:</span> {northLakeLocation.contact.phone}
              </p>
              <p className="break-all text-sm text-muted-foreground">
                <span className="font-medium">Email:</span> {northLakeLocation.contact.email}
              </p>
              <p className="text-sm text-muted-foreground"><ShopHours location={northLakeLocation} /></p>
              <Link href={locationUrl(northLakeLocation)} className="text-sm text-primary hover:underline">
                Shop details & directions
              </Link>
              <div><GoogleReviewButton shop={northLakeLocation} size="sm" /></div>
            </div>
          </div>

          {/* South Lake Tahoe Location */}
          <div className="md:col-span-3 space-y-4">
            <h3 className="text-lg font-bold">{southLakeLocation.name}</h3>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{formatStreetAddress(southLakeLocation.address)}</p>
              <p className="text-sm text-muted-foreground">{formatCityLine(southLakeLocation.address)}</p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Call:</span> {southLakeLocation.contact.phone}
              </p>
              <p className="break-all text-sm text-muted-foreground">
                <span className="font-medium">Email:</span> {southLakeLocation.contact.email}
              </p>
              <p className="text-sm text-muted-foreground"><ShopHours location={southLakeLocation} /></p>
              <Link href={locationUrl(southLakeLocation)} className="text-sm text-primary hover:underline">
                Shop details & directions
              </Link>
              <div><GoogleReviewButton shop={southLakeLocation} size="sm" /></div>
            </div>
          </div>
        </div>

        <div className="border-t mt-8 pt-8 text-center text-sm text-muted-foreground">
          {/* Christmas (lib/seasonal.ts): seasonal greeting, shown only in season */}
          <p className="ob-season-flex ob-footer-greet mb-5 items-center justify-center gap-3 text-balance text-foreground">
            <span aria-hidden="true" className="ob-footer-boot relative block w-8 shrink-0">
              <span className="ob-art ob-art-boot relative block" />
            </span>
            <span className="font-display text-base italic md:text-lg">
              <span className="ob-greet-xmas">Merry Christmas from the Olympic Bootworks crew. See you on the hill!</span>
              <span className="ob-greet-ny">Happy New Year from the Olympic Bootworks crew. See you on the hill!</span>
            </span>
          </p>
          <p>&copy; {new Date().getFullYear()} Olympic Bootworks. All rights reserved.</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link href="/privacy" className="text-xs text-muted-foreground hover:text-foreground hover:underline inline-block py-1.5">
              Privacy
            </Link>
            <CookieSettingsButton />
            <Link
              href="https://www.design-prism.com/?utm_source=olympicbootworks&utm_medium=referral&utm_campaign=olympicbootworks_2025-07"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors inline-block py-1.5"
            >
              website design
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

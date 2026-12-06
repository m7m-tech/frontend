import React from "react";
import FitToViewport from "./FitToViewport";

/**
 * Two-panel auth frame: form column (40%) + full-height hero image (60%).
 * Locked to one viewport — the page itself can never scroll; the form column
 * scales down via FitToViewport when space runs short.
 */
const AuthLayout = ({ hero, heroAlt = "", heroOverlay, footer, children }) => (
  <div className="flex h-dvh w-full overflow-hidden bg-[#FBFBFA] font-base text-black">
    <div className="flex h-full w-full flex-col lg:w-[40%]">
      <div className="min-h-0 flex-1 px-6 sm:px-10">
        <FitToViewport>
          <div className="mx-auto w-full max-w-[400px] py-6">{children}</div>
        </FitToViewport>
      </div>
      {footer && <div className="shrink-0 pb-[clamp(1rem,3vh,2rem)]">{footer}</div>}
    </div>

    <div className="relative hidden h-full lg:block lg:w-[60%]">
      <img src={hero} alt={heroAlt} className="absolute inset-0 h-full w-full object-cover" />
      {heroOverlay}
    </div>
  </div>
);

export default AuthLayout;

/** Copy that sits on the sign-up hero image. */
export const SignupHeroOverlay = () => (
  <>
    <div className="absolute left-[3.5%] top-[7%] max-w-[46%] text-black">
      <p className="text-[clamp(1.5rem,2.6vw,2.4rem)] font-bold leading-[1.15] tracking-[-0.01em]">
        Plan smarter.
        <br />
        Deliver better.
      </p>
      <p className="mt-3 text-[clamp(0.8rem,1vw,1rem)] leading-snug">
        Smart routing.
        <br />
        Efficient deliveries.
        <br />
        Keep your business moving.
      </p>
    </div>
    <div className="absolute bottom-[5%] right-[6%] text-white">
      <p className="text-[clamp(0.75rem,1vw,0.95rem)] leading-snug tracking-wide uppercase">
        Logistics
        <br />
        for a brighter
        <br />
        tomorrow
      </p>
      <span className="mt-2 block h-px w-[clamp(6rem,10vw,9rem)] bg-white" aria-hidden="true" />
    </div>
  </>
);

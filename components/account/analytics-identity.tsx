"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect, useRef } from "react";

import { recordSignUp } from "@/lib/account/actions";
import { NEW_ACCOUNT_WINDOW_MS } from "@/lib/account/constants";
import {
  captureError,
  currentPersonaType,
  identifyUser,
  isIdentified,
  resetUser,
  setSimulated,
} from "@/lib/analytics/client";
import { simulation } from "@/lib/analytics/events";
import { readWaitingPrompt } from "@/lib/waiting-prompt";

/**
 * Keeps PostHog in step with Clerk: identifies a signed-in user by their Clerk id,
 * marks test accounts and AI users as simulated, sends `signed_up` once for a new account, and
 * forgets the user after sign-out. Renders nothing.
 */
export function AnalyticsIdentity() {
  const { isLoaded, isSignedIn, user } = useUser();
  const handledUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      handledUserId.current = null;
      if (isIdentified()) resetUser();
      return;
    }

    if (handledUserId.current === user.id) return;
    handledUserId.current = user.id;

    // The person gets the marking too, so PostHog's "filter test accounts" can find AI users.
    const marking = simulation(user.primaryEmailAddress?.emailAddress, currentPersonaType());
    setSimulated(marking.simulated);
    identifyUser(user.id, marking);

    const isNew =
      user.publicMetadata.signupTracked !== true &&
      user.createdAt !== null &&
      Date.now() - user.createdAt.getTime() < NEW_ACCOUNT_WINDOW_MS;
    if (isNew) {
      recordSignUp({ hadWaitingPrompt: readWaitingPrompt() !== null })
        .then(() => user.reload())
        .catch((error: unknown) => captureError(error, { during: "record_sign_up" }));
    }
  }, [isLoaded, isSignedIn, user]);

  return null;
}

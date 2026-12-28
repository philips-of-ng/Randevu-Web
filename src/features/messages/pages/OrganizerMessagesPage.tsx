import React from "react";
import Inbox from "../components/Inbox";

/** Host inbox: questions from guests, answered here. */
export const OrganizerMessagesPage: React.FC = () => (
  <div className="-mx-4 -my-2 sm:mx-0 sm:my-0">
    <Inbox
      basePath="/organizer/messages"
      tone="organizer"
      emptyHint="No messages yet. When guests message you from an event page or your host profile, they show up here and we email you."
    />
  </div>
);

export default OrganizerMessagesPage;

import React from "react";
import { Link } from "react-router-dom";
import Inbox from "../components/Inbox";

/** Attendee inbox: conversations with event hosts. */
export const MessagesPage: React.FC = () => (
  <Inbox
    basePath="/messages"
    emptyHint={
      <>
        No conversations yet. Have a question about an event? Open it and tap <strong className="text-white">Message host</strong>.{" "}
        <Link to="/events" className="font-semibold text-white underline underline-offset-4">
          Browse events
        </Link>
      </>
    }
  />
);

export default MessagesPage;

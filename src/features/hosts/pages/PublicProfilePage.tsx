import React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ApiError } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import Avatar from "@/components/ui/Avatar";
import SocialLinks from "@/components/ui/SocialLinks";
import { getMember } from "../api";

/** A member's public page: name, photo, bio and social links. Nothing private. */
export const PublicProfilePage: React.FC = () => {
  const { username = "" } = useParams<{ username: string }>();
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ["member", username],
    enabled: Boolean(username),
    retry: (n, err) => !(err instanceof ApiError && err.status === 404) && n < 2,
    queryFn: () => getMember(username),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="mx-auto h-28 w-28 animate-pulse rounded-full bg-neutral-900" />
        <div className="mx-auto mt-6 h-10 w-1/2 animate-pulse bg-neutral-900" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <p className="font-serif text-4xl text-white">Profile not found</p>
        <p className="mt-2 text-sm text-neutral-400">There's no one here with that username.</p>
        <Link to="/events" className="mt-6 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          Back to Discover
        </Link>
      </div>
    );
  }

  const isMe = user?.username && user.username.toLowerCase() === data.username.toLowerCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6"
    >
      <Avatar name={data.fullName} src={data.avatarUrl} size={120} className="mx-auto" />
      <h1 className="mt-6 break-words font-serif text-5xl leading-[0.95] text-white">{data.fullName}</h1>
      <p className="mt-2 text-[14px] text-neutral-400">@{data.username}</p>
      {data.bio && <p className="mx-auto mt-6 max-w-lg whitespace-pre-line break-words text-[15px] leading-relaxed text-neutral-300">{data.bio}</p>}
      <SocialLinks socials={data.socials} className="mt-8 justify-center" />
      {isMe && (
        <Link to="/profile" className="mt-10 inline-block border border-white/15 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:border-white">
          Edit your profile
        </Link>
      )}
    </motion.div>
  );
};

export default PublicProfilePage;

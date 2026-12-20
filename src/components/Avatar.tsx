import { useEffect, useState } from 'react';
import { loadPublicProfile, type PublicProfile } from '../lib/publicProfile';

export function Avatar({ name, picture, large = false }: { name: string; picture?: string | null; large?: boolean }) {
  const classes = `avatar${large ? ' big' : ''}${picture ? ' has-picture' : ''}`;
  return (
    <span className={classes} aria-label={`${name}'s profile picture`}>
      {picture
        ? <img src={picture} alt="" />
        : name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/** Avatar for another learner: name + thumbnail come from publicProfiles/{uid}, never from their private profile. */
export function PublicAvatar({ uid, name }: { uid: string; name: string }) {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  useEffect(() => {
    let live = true;
    void loadPublicProfile(uid).then((p) => { if (live) setProfile(p); });
    return () => { live = false; };
  }, [uid]);
  return <Avatar name={profile?.displayName ?? name} picture={profile?.thumb} />;
}

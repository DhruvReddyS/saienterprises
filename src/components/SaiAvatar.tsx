import { createAvatar } from '@bible-strong/avatar-react';
import '@bible-strong/avatar-react/styles.css';
import definition from '@/assets/grok-bot.avatar.json';

const Avatar = createAvatar(definition);

export type SaiAvatarAnimation = keyof typeof definition.animations;

const SaiAvatar = ({ animation = 'idle', size = 40 }: { animation?: SaiAvatarAnimation; size?: number }) => (
  <Avatar animation={animation} size={size} ariaLabel="Sai Enterprises animated assistant" />
);

export default SaiAvatar;

import type { ComponentBindingAction } from './types.js';

export const LPG_CUSTOM_ID_PREFIX = 'lpg:';

/**
 * Encodes structured interactive actions into Discord-safe custom_ids (<= 100 chars)
 * so built-in panels and templates work seamlessly without extra setup,
 * while also supporting arbitrary custom_ids mapped in the component_bindings table.
 */
export function encodeBuiltInActionCustomId(action: ComponentBindingAction, suffix = ''): string {
  const safeSuffix = suffix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const tag = safeSuffix ? `:${safeSuffix}` : '';

  switch (action.kind) {
    case 'role_toggle':
      return `lpg:role_toggle:${action.roleId}${tag}`.slice(0, 100);
    case 'role_add':
      return `lpg:role_add:${action.roleId}${tag}`.slice(0, 100);
    case 'role_remove':
      return `lpg:role_remove:${action.roleId}${tag}`.slice(0, 100);
    case 'ticket_open':
      return `lpg:ticket_open:${(action.categoryLabel ?? 'general').toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 32)}${tag}`.slice(0, 100);
    case 'ticket_close':
      return `lpg:ticket_close${tag}`.slice(0, 100);
    case 'suggestion_open':
      return `lpg:suggestion_open${tag}`.slice(0, 100);
    case 'suggestion_vote':
      return `lpg:suggestion_vote:${action.direction}${tag}`.slice(0, 100);
    case 'verify_roblox':
      return `lpg:verify_roblox${tag}`.slice(0, 100);
    case 'ephemeral_reply':
      return `lpg:ephemeral:${safeSuffix || 'info'}`.slice(0, 100);
    case 'role_select_menu':
      return `lpg:role_menu:${safeSuffix || 'default'}`.slice(0, 100);
    case 'role_picker':
      return `lpg:role_picker:${safeSuffix || 'default'}`.slice(0, 100);
    case 'user_picker':
      return `lpg:user_picker:${action.mode ?? 'inspect'}${tag}`.slice(0, 100);
  }
}

export function decodeBuiltInCustomId(customId: string): ComponentBindingAction | null {
  if (!customId.startsWith(LPG_CUSTOM_ID_PREFIX)) {
    return null;
  }

  const parts = customId.split(':');
  const kind = parts[1];

  switch (kind) {
    case 'role_toggle':
      return parts[2] ? { kind: 'role_toggle', roleId: parts[2] } : null;
    case 'role_add':
      return parts[2] ? { kind: 'role_add', roleId: parts[2] } : null;
    case 'role_remove':
      return parts[2] ? { kind: 'role_remove', roleId: parts[2] } : null;
    case 'ticket_open':
      return { kind: 'ticket_open', categoryLabel: parts[2] || 'general' };
    case 'ticket_close':
      return { kind: 'ticket_close' };
    case 'suggestion_open':
      return { kind: 'suggestion_open' };
    case 'suggestion_vote':
      return parts[2] === 'up' || parts[2] === 'down'
        ? { kind: 'suggestion_vote', direction: parts[2] }
        : null;
    case 'verify_roblox':
      return { kind: 'verify_roblox' };
    case 'role_menu':
      return { kind: 'role_select_menu', exclusive: false };
    case 'role_picker':
      return { kind: 'role_picker' };
    case 'user_picker':
      return {
        kind: 'user_picker',
        mode: parts[2] === 'ticket_add' ? 'ticket_add' : 'inspect',
      };
    default:
      return null;
  }
}

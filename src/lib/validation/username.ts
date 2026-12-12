import {
  USERNAME_ERROR_MESSAGE,
  USERNAME_PATTERN,
} from '../config/game-config'

const usernameRegex = new RegExp(USERNAME_PATTERN)

export function validateUsername(username: string): string | null {
  if (!username.trim()) {
    return 'Choose a username to begin your adventure.'
  }

  if (!usernameRegex.test(username.trim())) {
    return USERNAME_ERROR_MESSAGE
  }

  return null
}

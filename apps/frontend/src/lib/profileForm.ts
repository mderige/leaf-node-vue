import { BIO_MAX_LENGTH, NAME_MAX_LENGTH } from '@leaf-node/shared'
import { optionalLine, optionalParagraphs } from './formText'

/** The settings form's name, checked against the API's limit, with the same messages it sends. */
export const nameSchema = optionalLine(NAME_MAX_LENGTH, {
  tooLong: `Names can have at most ${NAME_MAX_LENGTH} characters.`,
  notOneLine: 'Names must be a single line of text.',
})

/** The settings form's bio, checked the same way. */
export const bioSchema = optionalParagraphs(BIO_MAX_LENGTH, {
  tooLong: `Bios can have at most ${BIO_MAX_LENGTH} characters.`,
  notPlain: 'Bios must be plain text.',
})

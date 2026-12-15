import DOMPurify from 'dompurify'

export const { isValidAttribute } = DOMPurify

export default DOMPurify.sanitize

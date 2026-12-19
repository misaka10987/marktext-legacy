import axios from 'axios'

// Dictionary downloads use Node streams in the Electron renderer.
export default axios.create({ adapter: 'http' })

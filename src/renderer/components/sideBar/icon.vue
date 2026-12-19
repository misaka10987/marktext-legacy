<template>
    <span :class="className" class="file-icon"></span>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import icons from 'muya/lib/ui/fileIcons'

const fileIcons = icons as typeof icons & { getClassByName: (name: string) => string | null }

export default defineComponent({
  props: {
    name: {
      type: String,
      required: true,
      default: 'mock.md'
    }
  },
  computed: {
    className () {
      let classNames = fileIcons.getClassByName(this.name ? this.name : 'mock.md')

      if (!classNames) {
        // Use fallback icon when the icon is unknown.
        classNames = fileIcons.getClassByName('mock.md')
      }
      return (classNames || '').split(/\s/)
    }
  }
})
</script>

<style scoped>
  .file-icon {
    flex-shrink: 0;
    margin-right: 5px;
  }
</style>

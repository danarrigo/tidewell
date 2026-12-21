<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import DOMPurify from 'dompurify'
import { marked } from 'marked'

const props = defineProps<{ source: string; formattingOnly?: boolean }>()
const element = ref<HTMLElement | null>(null)

function render(source: string) {
  if (!element.value) return
  element.value.innerHTML = DOMPurify.sanitize(
    marked.parse(source, { async: false }) as string,
    props.formattingOnly
      ? {
          // Shared instructions are formatting, not an external-media/interactive
          // content channel. In particular, never fetch a leader's tracking image.
          ALLOWED_TAGS: [
            'p',
            'br',
            'hr',
            'h1',
            'h2',
            'h3',
            'h4',
            'h5',
            'h6',
            'ul',
            'ol',
            'li',
            'dl',
            'dt',
            'dd',
            'pre',
            'code',
            'em',
            'strong',
            'b',
            'i',
            's',
            'del',
            'blockquote',
            'a',
            'table',
            'thead',
            'tbody',
            'tfoot',
            'tr',
            'td',
            'th',
            'div',
            'span',
          ],
          ALLOWED_ATTR: ['href', 'title', 'colspan', 'rowspan'],
          ALLOW_DATA_ATTR: false,
        }
      : {},
  )
}

watch([() => props.source, () => props.formattingOnly], () => render(props.source))
onMounted(() => render(props.source))
</script>

<template>
  <div ref="element" class="safe-markdown" />
</template>

<style scoped>
/* Tailwind's preflight strips headings, lists and quotes of their styling; restore a quiet,
   readable document rhythm for rendered Markdown wherever it appears. */
.safe-markdown {
  --markdown-rule: rgb(226 232 240);
  --markdown-quote-rule: rgb(203 213 225);
  --markdown-quote-text: rgb(71 85 105);
  overflow-wrap: anywhere;
}
.safe-markdown :deep(:first-child) {
  margin-top: 0;
}
.safe-markdown :deep(:last-child) {
  margin-bottom: 0;
}
.safe-markdown :deep(h1),
.safe-markdown :deep(h2),
.safe-markdown :deep(h3),
.safe-markdown :deep(h4),
.safe-markdown :deep(h5),
.safe-markdown :deep(h6) {
  margin: 1.75em 0 0.5em;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.01em;
}
.safe-markdown :deep(h1) {
  font-size: 1.5em;
}
.safe-markdown :deep(h2) {
  font-size: 1.25em;
}
.safe-markdown :deep(h3) {
  font-size: 1.1em;
}
.safe-markdown :deep(p),
.safe-markdown :deep(ul),
.safe-markdown :deep(ol),
.safe-markdown :deep(dl),
.safe-markdown :deep(blockquote),
.safe-markdown :deep(pre),
.safe-markdown :deep(table) {
  margin: 0.75em 0;
}
.safe-markdown :deep(p),
.safe-markdown :deep(li) {
  line-height: 1.75;
}
.safe-markdown :deep(ul),
.safe-markdown :deep(ol) {
  padding-left: 1.5rem;
}
.safe-markdown :deep(ul) {
  list-style: disc;
}
.safe-markdown :deep(ol) {
  list-style: decimal;
}
.safe-markdown :deep(li + li) {
  margin-top: 0.25em;
}
.safe-markdown :deep(li > ul),
.safe-markdown :deep(li > ol) {
  margin: 0.25em 0;
}
.safe-markdown :deep(blockquote) {
  border-left: 2px solid var(--markdown-quote-rule);
  padding-left: 1rem;
  color: var(--markdown-quote-text);
}
.safe-markdown :deep(hr) {
  margin: 1.5em 0;
  border-color: var(--markdown-rule);
}
.safe-markdown :deep(a) {
  text-decoration: underline;
  text-underline-offset: 2px;
}
.safe-markdown :deep(code) {
  border-radius: 0.25rem;
  background: rgb(148 163 184 / 0.15);
  padding: 0.125rem 0.3rem;
  font-size: 0.875em;
}
.safe-markdown :deep(pre),
.safe-markdown :deep(table) {
  max-width: 100%;
  overflow-x: auto;
  overflow-wrap: normal;
}
.safe-markdown :deep(pre) {
  border-radius: 0.5rem;
  background: rgb(148 163 184 / 0.12);
  padding: 0.75rem 1rem;
  line-height: 1.6;
}
.safe-markdown :deep(pre code) {
  background: none;
  padding: 0;
}
.safe-markdown :deep(table) {
  display: block;
  border-collapse: collapse;
}
.safe-markdown :deep(th),
.safe-markdown :deep(td) {
  border: 1px solid var(--markdown-rule);
  padding: 0.375rem 0.75rem;
  text-align: left;
  vertical-align: top;
}
.safe-markdown :deep(th) {
  font-weight: 600;
}
.safe-markdown :deep(img) {
  max-width: 100%;
}
</style>

<style>
:root.dark .safe-markdown {
  --markdown-rule: rgb(30 41 59);
  --markdown-quote-rule: rgb(51 65 85);
  --markdown-quote-text: rgb(148 163 184);
}
</style>

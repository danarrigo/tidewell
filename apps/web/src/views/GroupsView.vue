<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Copy, RefreshCw } from '@lucide/vue'
import * as api from '../api/client'
import type { GroupAction, GroupInviteReference, GroupMember, GroupSummary } from '../api/types'
import GroupJoinPanel from '../components/GroupJoinPanel.vue'
import { useGroupsStore, GROUP_ROSTER_NOTICE_VERSION } from '../stores/groups'
import { useWorkspaceStore } from '../stores/workspace'

const groups = useGroupsStore()
const workspace = useWorkspaceStore()
const selectedHeading = ref<HTMLElement | null>(null)
const name = ref('')
const createAcknowledged = ref(false)
const timezone = ref(workspace.user?.timezone || 'UTC')
const inviteKind = ref<'direct' | 'link' | 'code'>('direct')
const inviteHandle = ref('')
const inviteUses = ref(10)
const issuedCredential = ref('')
const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
const reference = ref<GroupInviteReference | null>(null)
const localError = ref('')
const editing = ref<GroupSummary | null>(null)
const editName = ref('')
const editTimezone = ref('UTC')
const editApproval = ref(true)
const group = computed(() => groups.detail?.group)
const owner = computed(() => group.value?.my_role === 'owner')
const leader = computed(() => ['owner', 'leader'].includes(group.value?.my_role || ''))
const locked = computed(() => !groups.canWrite || !!editing.value)
const roleLabel = (role: string) => role.charAt(0).toUpperCase() + role.slice(1)
const memberCount = (count: number) => `${count} ${count === 1 ? 'member' : 'members'}`
const invitationLabel = (kind: string) =>
  kind === 'direct'
    ? 'Direct invitation'
    : kind === 'link'
      ? 'Invite link'
      : kind === 'code'
        ? 'Join code'
        : kind
const shortDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' })
let alive = true
let generation = 0
function scope() {
  const version = generation,
    actor = workspace.user?.id
  return () => alive && version === generation && actor === workspace.user?.id
}
async function selectGroup(id: string) {
  if (editing.value || groups.loading || groups.busy) return
  const current = scope()
  await groups.select(id)
  if (!current() || groups.detail?.group.id !== id) return
  await nextTick()
  if (!current()) return
  selectedHeading.value?.focus({ preventScroll: true })
  if (window.matchMedia('(max-width: 1023px)').matches)
    selectedHeading.value?.scrollIntoView({ block: 'start' })
}
async function create() {
  if (locked.value || !name.value.trim() || !createAcknowledged.value) return
  const current = scope()
  const result = await groups.write((actor, signal) =>
    api.createGroup(
      {
        expected_user_id: actor,
        name: name.value,
        timezone: timezone.value,
        confirm_roster_visibility: true,
        roster_notice_version: GROUP_ROSTER_NOTICE_VERSION,
      },
      signal,
    ),
  )
  if (result && current()) {
    name.value = ''
    await selectGroup(result.id)
  }
}
async function act(action: GroupAction, selected = group.value) {
  if (!selected || !groups.canWrite) return undefined
  const version = selected.version,
    id = selected.id
  return groups.write((actor, signal) =>
    api.mutateGroup(id, { expected_user_id: actor, expected_version: version, action }, signal),
  )
}
function beginEdit() {
  if (!owner.value || !group.value || locked.value) return
  editing.value = { ...group.value }
  editName.value = group.value.name
  editTimezone.value = group.value.timezone
  editApproval.value = group.value.approval_required
}
async function saveEdit() {
  if (!editing.value || !group.value || !owner.value || !groups.canWrite) return
  if (editing.value.version !== group.value.version) {
    localError.value = 'Review the latest values before applying your draft to a new version.'
    return
  }
  const current = scope()
  const result = await act(
    {
      kind: 'update',
      name: editName.value,
      timezone: editTimezone.value,
      approval_required: editApproval.value,
    },
    editing.value,
  )
  if (result && current()) {
    editing.value = null
    localError.value = ''
  }
}
function adoptCurrentVersion() {
  if (!group.value || !owner.value || !editing.value) return
  if (
    window.confirm(
      'Use the latest group version with your draft values? Review the current name, timezone and joining policy shown below before confirming.',
    )
  )
    editing.value = { ...group.value }
}
async function issue() {
  if (!group.value || locked.value || !leader.value) return
  const current = scope(),
    snapshot = group.value
  issuedCredential.value = ''
  const result = await groups.write((actor, signal) =>
    api.issueGroupInvitation(
      snapshot.id,
      {
        expected_user_id: actor,
        expected_version: snapshot.version,
        kind: inviteKind.value,
        handle: inviteKind.value === 'direct' ? inviteHandle.value : null,
        max_uses: inviteKind.value === 'direct' ? 1 : inviteUses.value,
      },
      signal,
    ),
  )
  if (!result || !current()) return
  if (result.credential) {
    if (result.invitation.kind === 'link') {
      const link = new URL('/join', window.location.origin)
      link.hash = new URLSearchParams({ invite: result.credential }).toString()
      issuedCredential.value = link.href
    } else issuedCredential.value = result.credential
  } else {
    inviteHandle.value = ''
    groups.message = 'Invitation sent. The recipient must accept it.'
  }
}
async function copyCredential() {
  localError.value = ''
  copied.value = false
  clearTimeout(copiedTimer)
  try {
    await navigator.clipboard.writeText(issuedCredential.value)
    copied.value = true
    copiedTimer = setTimeout(() => {
      copied.value = false
    }, 3000)
  } catch {
    localError.value = 'Clipboard unavailable. Select and copy the credential manually.'
  }
}
async function memberAction(member: GroupMember, action: 'role' | 'remove' | 'offer' | 'allow') {
  if (!group.value || locked.value || !owner.value) return
  if (action === 'role') {
    const role = member.role === 'leader' ? 'member' : 'leader'
    if (window.confirm(`Make @${member.handle} a ${role}?`))
      await act({
        kind: 'set_role',
        membership_id: member.id,
        expected_membership_version: member.version,
        role,
      })
  } else if (action === 'remove') {
    if (
      window.confirm(
        `Remove @${member.handle}? Their group access and personal group progress are removed. Existing links cannot add them back until you allow a fresh invitation.`,
      )
    )
      await act({
        kind: 'remove',
        membership_id: member.id,
        expected_membership_version: member.version,
      })
  } else if (action === 'offer') {
    if (
      window.confirm(
        `Offer ownership to @${member.handle}? They must accept. You will remain a leader after transfer.`,
      )
    )
      await act({ kind: 'offer_ownership', membership_id: member.id })
  } else if (
    window.confirm(
      `Allow @${member.handle} to receive a fresh invitation? This does not join them or restore old progress.`,
    )
  )
    await act({
      kind: 'allow_rejoin',
      membership_id: member.id,
      expected_membership_version: member.version,
    })
}
async function revokeInvitation(id: string, version: number) {
  if (!group.value || locked.value || !leader.value) return
  const snapshot = group.value
  await groups.write((actor, signal) =>
    api.revokeGroupInvitation(
      snapshot.id,
      id,
      { expected_user_id: actor, expected_version: version },
      signal,
    ),
  )
}
async function declineInvitation(id: string, version: number) {
  if (locked.value) return
  await groups.write((actor, signal) =>
    api.declineGroupInvitation(id, { expected_user_id: actor, expected_version: version }, signal),
  )
}
async function removeGroup() {
  if (!group.value || locked.value || !owner.value) return
  if (
    window.confirm(
      `Delete ${group.value.name} for everyone? Undo is available for 60 seconds unless membership changes. This does not delete personal tasks or events.`,
    )
  )
    await act({ kind: 'delete', confirmation: 'DELETE GROUP' })
}
async function leave() {
  if (!group.value || locked.value || owner.value) return
  if (
    window.confirm(
      'Leave this group? Your group progress is removed; rejoining starts fresh. Your personal content stays unchanged.',
    )
  )
    await act({ kind: 'leave', expected_membership_version: group.value.my_membership_version })
}
async function reviewJoin(id: string, version: number, approve: boolean) {
  if (locked.value || !leader.value) return
  if (
    window.confirm(
      approve ? 'Approve this member joining the group?' : 'Decline this join request?',
    )
  )
    await act({ kind: 'review_join', request_id: id, expected_request_version: version, approve })
}
watch(issuedCredential, () => {
  copied.value = false
})
watch([name, timezone], () => {
  createAcknowledged.value = false
})
watch(
  () => groups.selectedId,
  () => {
    issuedCredential.value = ''
    reference.value = null
  },
)
watch(
  () => workspace.user?.id,
  () => {
    generation++
    name.value = ''
    timezone.value = workspace.user?.timezone || 'UTC'
    inviteHandle.value = ''
    issuedCredential.value = ''
    reference.value = null
    editing.value = null
    localError.value = ''
  },
  { flush: 'sync' },
)
onBeforeUnmount(() => {
  clearTimeout(copiedTimer)
  alive = false
  generation++
})
</script>

<template>
  <div class="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="page-title !mt-0">Groups</h1>
        <p class="page-description">Shared planning without sharing your personal workspace.</p>
      </div>
      <button
        class="secondary-button"
        type="button"
        :disabled="groups.loading || groups.busy"
        @click="groups.refresh"
      >
        <RefreshCw
          :size="14"
          aria-hidden="true"
          :class="{ 'animate-spin': groups.loading && groups.known }"
        />
        {{ groups.loading ? 'Refreshing…' : 'Refresh groups' }}
      </button>
    </div>
    <p
      v-if="groups.error || localError"
      role="alert"
      class="mt-5 text-sm text-rose-700 dark:text-rose-400"
    >
      {{ groups.error || localError }}
    </p>
    <p
      v-if="groups.message"
      role="status"
      class="mt-4 text-sm text-emerald-700 dark:text-emerald-400"
    >
      {{ groups.message }}
    </p>
    <p
      v-if="!groups.known && groups.loading"
      role="status"
      class="mt-8 text-sm text-slate-500 dark:text-slate-400"
    >
      Checking group availability…
    </p>
    <p
      v-else-if="groups.known && !groups.enabled"
      class="mt-8 text-sm leading-6 text-slate-500 dark:text-slate-400"
    >
      Groups are not available on this installation yet. Your personal workspace is unchanged.
    </p>
    <template v-else-if="groups.enabled">
      <p class="mt-5 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">
        You need an
        <RouterLink to="/settings#settings-handle" class="underline underline-offset-4"
          >@handle in Settings</RouterLink
        >
        to create or join a group. Personal progress stays private unless you choose to share it.
      </p>
      <div class="mt-8 grid min-w-0 gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside class="min-w-0" aria-label="Your groups">
          <h2 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Your groups</h2>
          <p
            v-if="!groups.items.length && !groups.loading"
            class="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400"
          >
            No groups yet. Create one below, or join with a code or invitation link.
          </p>
          <ul class="mt-3 space-y-1.5">
            <li v-for="item in groups.items" :key="item.id" class="min-w-0">
              <div
                v-if="item.deleted_at"
                class="rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700"
              >
                <p class="break-words text-sm font-medium text-slate-600 dark:text-slate-300">
                  {{ item.name }}
                </p>
                <p class="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Deleted. Undo works only while membership is unchanged.
                </p>
                <button
                  type="button"
                  class="secondary-button mt-3"
                  :disabled="locked"
                  @click="act({ kind: 'restore' }, item)"
                >
                  Undo group deletion
                </button>
              </div>
              <button
                v-else
                class="block w-full min-w-0 rounded-lg border px-3 py-2.5 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-60"
                :class="
                  groups.selectedId === item.id
                    ? 'border-slate-400 bg-slate-100 dark:border-slate-600 dark:bg-slate-900'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:bg-slate-900/60'
                "
                :disabled="groups.loading || groups.busy || !!editing"
                type="button"
                :aria-pressed="groups.selectedId === item.id"
                @click="selectGroup(item.id)"
              >
                <span
                  class="block break-words font-medium text-slate-900 [overflow-wrap:anywhere] dark:text-slate-100"
                  >{{ item.name }}</span
                ><span class="mt-0.5 block text-xs text-slate-500 dark:text-slate-400"
                  >{{ roleLabel(item.my_role) }} · {{ memberCount(item.member_count) }}</span
                >
              </button>
            </li>
          </ul>
          <details
            :open="!groups.items.length"
            class="mt-6 border-t border-slate-200 pt-2 dark:border-slate-800"
          >
            <summary
              class="cursor-pointer py-3 text-sm font-semibold text-slate-900 outline-offset-4 dark:text-slate-100"
            >
              Create a group
            </summary>
            <form class="mt-2" aria-label="Create group" @submit.prevent="create">
              <label class="field-label" for="group-name">Group name</label
              ><input
                id="group-name"
                v-model="name"
                class="field-input"
                maxlength="120"
                required
                :disabled="locked"
              />
              <label class="field-label mt-4" for="group-timezone">Group timezone</label
              ><input
                id="group-timezone"
                v-model="timezone"
                class="field-input"
                maxlength="64"
                required
                :disabled="locked"
                aria-describedby="group-timezone-help"
              />
              <p
                id="group-timezone-help"
                class="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400"
              >
                IANA name, for example Asia/Jakarta. Used for shared deadlines.
              </p>
              <p class="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Members see your display name, @handle and role, not your email or personal content.
                Joining by link or code needs leader approval by default. You can own up to 5 groups
                and join up to 20.
              </p>
              <label class="mt-4 flex items-start gap-3 text-sm leading-6"
                ><input
                  v-model="createAcknowledged"
                  type="checkbox"
                  class="mt-1 size-4 shrink-0 accent-slate-900 dark:accent-slate-200"
                  :disabled="locked"
                /><span
                  >I agree that group members can see my display name, @handle and role. Personal
                  content stays private.</span
                ></label
              >
              <button
                class="primary-button mt-4"
                type="submit"
                :disabled="locked || !name.trim() || !createAcknowledged"
              >
                Create group
              </button>
            </form>
          </details>
        </aside>
        <div class="min-w-0 space-y-6">
          <section
            v-if="editing && !group"
            class="rounded-lg border border-amber-300 p-5 dark:border-amber-800"
            aria-label="Unsaved group draft"
          >
            <h2 class="text-sm font-semibold">Unsaved group draft</h2>
            <p class="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              The group is no longer available. Your draft is kept here for copying; it cannot be
              saved.
            </p>
            <label class="field-label mt-4" for="orphaned-group-name">Draft name</label
            ><input id="orphaned-group-name" :value="editName" class="field-input" readonly /><label
              class="field-label mt-4"
              for="orphaned-group-timezone"
              >Draft timezone</label
            ><input
              id="orphaned-group-timezone"
              :value="editTimezone"
              class="field-input"
              readonly
            /><button class="secondary-button mt-4" type="button" @click="editing = null">
              Discard draft
            </button>
          </section>
          <p
            v-if="!groups.detail && !editing && groups.items.some((item) => !item.deleted_at)"
            class="rounded-lg border border-dashed border-slate-300 p-5 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400"
          >
            Select a group to see its members, invitations and assignments.
          </p>
          <section
            v-if="groups.detail && group"
            class="min-w-0 rounded-lg border border-slate-200 p-5 sm:p-6 dark:border-slate-800"
            aria-labelledby="selected-group-heading"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <h2
                  id="selected-group-heading"
                  ref="selectedHeading"
                  tabindex="-1"
                  class="scroll-mt-20 break-words text-lg font-semibold text-slate-950 outline-none [overflow-wrap:anywhere] dark:text-white"
                >
                  {{ group.name }}
                </h2>
                <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {{ roleLabel(group.my_role) }} · {{ memberCount(group.member_count) }} ·
                  {{ group.timezone }}
                </p>
              </div>
              <div v-if="!editing" class="flex flex-wrap gap-2">
                <RouterLink
                  v-if="!groups.busy"
                  :to="{ name: 'group-assignments', params: { groupId: group.id } }"
                  class="primary-button"
                  >View assignments</RouterLink
                >
                <button
                  v-if="owner"
                  class="secondary-button"
                  type="button"
                  :disabled="locked"
                  @click="beginEdit"
                >
                  Edit group
                </button>
              </div>
            </div>
            <form
              v-if="editing"
              class="mt-5 border-t border-slate-200 pt-5 dark:border-slate-800"
              aria-label="Edit group"
              @submit.prevent="saveEdit"
            >
              <div class="grid gap-4 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="field-label" for="edit-group-name">Group name</label
                  ><input
                    id="edit-group-name"
                    v-model="editName"
                    class="field-input"
                    maxlength="120"
                    required
                    :disabled="groups.busy"
                  />
                </div>
                <div class="min-w-0">
                  <label class="field-label" for="edit-group-timezone">Group timezone</label
                  ><input
                    id="edit-group-timezone"
                    v-model="editTimezone"
                    class="field-input"
                    maxlength="64"
                    required
                    :disabled="groups.busy"
                  />
                </div>
              </div>
              <label class="mt-4 flex items-start gap-3 text-sm leading-6"
                ><input
                  v-model="editApproval"
                  type="checkbox"
                  class="mt-1 size-4 shrink-0 accent-slate-900 dark:accent-slate-200"
                  :disabled="groups.busy"
                /><span
                  >Require leader approval for link/code joins. When off, anyone with a valid
                  invitation can confirm membership.</span
                ></label
              >
              <p v-if="!owner" class="mt-3 text-sm text-amber-800 dark:text-amber-300">
                You no longer own this group. Copy your draft before closing it.
              </p>
              <div
                v-if="editing.version !== group.version"
                class="mt-4 rounded-lg border border-amber-300 p-4 text-sm leading-6 dark:border-amber-800"
              >
                <p>
                  Latest values: {{ group.name }}, {{ group.timezone }},
                  {{
                    group.approval_required ? 'approval required' : 'immediate confirmed joining'
                  }}. Your draft has not been overwritten.
                </p>
                <button
                  class="secondary-button mt-3"
                  type="button"
                  :disabled="!owner || groups.stale"
                  @click="adoptCurrentVersion"
                >
                  Review and apply draft to latest version
                </button>
              </div>
              <div class="mt-5 flex flex-wrap gap-2">
                <button
                  class="primary-button"
                  type="submit"
                  :disabled="!groups.canWrite || !owner || editing.version !== group.version"
                >
                  Save group</button
                ><button
                  class="secondary-button"
                  type="button"
                  :disabled="groups.busy"
                  @click="editing = null"
                >
                  Cancel edit
                </button>
              </div>
            </form>
            <div
              v-if="groups.detail.ownership_offer"
              class="mt-5 rounded-lg border border-amber-300 p-4 text-sm leading-6 dark:border-amber-800"
            >
              <template
                v-if="groups.detail.ownership_offer.to_membership_id === group.my_membership_id"
                ><p>
                  You have an ownership offer. Accepting gives you responsibility for membership and
                  shared group content.
                </p>
                <button
                  class="primary-button mt-3"
                  type="button"
                  :disabled="locked"
                  @click="
                    act({ kind: 'accept_ownership', offer_id: groups.detail.ownership_offer.id })
                  "
                >
                  Accept ownership
                </button></template
              >
              <template v-else-if="owner"
                ><p>An ownership offer is awaiting acceptance.</p>
                <button
                  class="secondary-button mt-3"
                  type="button"
                  :disabled="locked"
                  @click="act({ kind: 'cancel_ownership' })"
                >
                  Cancel ownership offer
                </button></template
              >
            </div>

            <div class="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Members
                <span class="font-normal text-slate-500 dark:text-slate-400"
                  >({{ groups.detail.members.length }})</span
                >
              </h3>
              <ul class="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                <li
                  v-for="person in groups.detail.members"
                  :key="person.id"
                  class="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div class="min-w-0">
                    <p class="flex flex-wrap items-center gap-2 text-sm">
                      <span
                        class="break-words font-medium text-slate-900 [overflow-wrap:anywhere] dark:text-slate-100"
                        >{{ person.display_name || '@' + person.handle }}</span
                      >
                      <span
                        class="inline-flex items-center rounded-full border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-400"
                        >{{ roleLabel(person.role) }}</span
                      >
                    </p>
                    <p class="mt-0.5 break-all text-xs text-slate-500 dark:text-slate-400">
                      @{{ person.handle }}
                    </p>
                  </div>
                  <div
                    v-if="owner && person.user_id !== group.owner_id"
                    class="flex flex-wrap gap-2"
                  >
                    <button
                      class="secondary-button"
                      type="button"
                      :disabled="locked"
                      @click="memberAction(person, 'role')"
                    >
                      {{ person.role === 'leader' ? 'Make member' : 'Make leader' }}</button
                    ><button
                      class="secondary-button"
                      type="button"
                      :disabled="locked"
                      @click="memberAction(person, 'offer')"
                    >
                      Offer ownership</button
                    ><button
                      class="secondary-button text-rose-700 dark:text-rose-400"
                      type="button"
                      :disabled="locked"
                      @click="memberAction(person, 'remove')"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              </ul>
            </div>
            <div
              v-if="owner && groups.detail.removed_members.length"
              class="mt-4 border-t border-slate-200 pt-5 dark:border-slate-800"
            >
              <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Removed members
              </h3>
              <ul class="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                <li
                  v-for="person in groups.detail.removed_members"
                  :key="person.id"
                  class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <span class="break-all text-slate-600 dark:text-slate-300"
                    >@{{ person.handle }}</span
                  ><button
                    class="secondary-button"
                    type="button"
                    :disabled="locked"
                    @click="memberAction(person, 'allow')"
                  >
                    Allow fresh invitation
                  </button>
                </li>
              </ul>
            </div>
            <div v-if="leader" class="mt-4 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Invite members
              </h3>
              <form class="mt-3" aria-label="Invite group members" @submit.prevent="issue">
                <div class="grid gap-4 sm:grid-cols-2">
                  <div class="min-w-0">
                    <label class="field-label" for="group-invite-kind">Invitation type</label
                    ><select
                      id="group-invite-kind"
                      v-model="inviteKind"
                      class="field-input"
                      :disabled="locked"
                    >
                      <option value="direct">Invite by @handle</option>
                      <option value="link">Invite link</option>
                      <option value="code">Join code</option>
                    </select>
                  </div>
                  <div v-if="inviteKind === 'direct'" class="min-w-0">
                    <label class="field-label" for="group-invite-handle">Recipient @handle</label
                    ><input
                      id="group-invite-handle"
                      v-model="inviteHandle"
                      class="field-input"
                      maxlength="31"
                      required
                      autocomplete="off"
                      placeholder="@classmate"
                      :disabled="locked"
                    />
                  </div>
                  <div v-else class="min-w-0">
                    <label class="field-label" for="group-invite-uses">Maximum joins</label
                    ><input
                      id="group-invite-uses"
                      v-model.number="inviteUses"
                      type="number"
                      min="1"
                      max="100"
                      required
                      class="field-input"
                      :disabled="locked"
                    />
                  </div>
                </div>
                <p class="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Invitations expire after 7 days and never grant leader privileges. Direct
                  recipients must accept;
                  {{
                    group.approval_required
                      ? 'link/code joins require leader approval.'
                      : 'link/code joins require confirmation.'
                  }}
                </p>
                <button class="primary-button mt-4" type="submit" :disabled="locked">
                  {{ inviteKind === 'direct' ? 'Send invitation' : 'Create invitation' }}
                </button>
              </form>
              <div v-if="issuedCredential" class="mt-4">
                <label class="field-label" for="issued-group-invitation"
                  >Copy now - only shown once</label
                ><textarea
                  id="issued-group-invitation"
                  :value="issuedCredential"
                  class="field-input h-auto break-all py-2 font-mono"
                  readonly
                  rows="3"
                />
                <div class="mt-3 flex flex-wrap items-center gap-3">
                  <button class="secondary-button" type="button" @click="copyCredential">
                    <Copy :size="14" aria-hidden="true" /> Copy invitation
                  </button>
                  <span aria-live="polite" class="text-sm text-emerald-700 dark:text-emerald-400">{{
                    copied ? 'Copied' : ''
                  }}</span>
                </div>
              </div>
              <template v-if="groups.detail.invitations.length">
                <h4 class="mt-6 text-sm font-medium text-slate-900 dark:text-slate-100">
                  Active invitations
                </h4>
                <ul class="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                  <li
                    v-for="invitation in groups.detail.invitations"
                    :key="invitation.id"
                    class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div class="min-w-0">
                      <p class="break-all text-slate-900 dark:text-slate-100">
                        {{ invitationLabel(invitation.kind)
                        }}{{
                          invitation.recipient_handle ? ' for @' + invitation.recipient_handle : ''
                        }}
                      </p>
                      <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {{ invitation.uses }}/{{ invitation.max_uses }} used · expires
                        {{ shortDate(invitation.expires_at) }}
                      </p>
                    </div>
                    <button
                      class="secondary-button"
                      type="button"
                      :disabled="locked"
                      @click="revokeInvitation(invitation.id, invitation.version)"
                    >
                      Revoke invitation
                    </button>
                  </li>
                </ul>
              </template>
              <div v-if="groups.detail.join_requests.length" class="mt-6">
                <h4 class="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Join requests
                  <span class="font-normal text-slate-500 dark:text-slate-400"
                    >({{ groups.detail.join_requests.length }})</span
                  >
                </h4>
                <ul class="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                  <li
                    v-for="request in groups.detail.join_requests"
                    :key="request.id"
                    class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span class="break-all">@{{ request.handle }}</span>
                    <div class="flex flex-wrap gap-2">
                      <button
                        class="secondary-button"
                        type="button"
                        :disabled="locked"
                        @click="reviewJoin(request.id, request.version, true)"
                      >
                        Approve request</button
                      ><button
                        class="secondary-button"
                        type="button"
                        :disabled="locked"
                        @click="reviewJoin(request.id, request.version, false)"
                      >
                        Decline request
                      </button>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
            <div
              class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800"
            >
              <p class="max-w-md text-xs leading-5 text-slate-500 dark:text-slate-400">
                {{
                  owner
                    ? 'Deleting removes the group for everyone. Personal tasks and events are not affected.'
                    : 'Leaving removes your group progress. Your personal content stays unchanged.'
                }}
              </p>
              <button
                v-if="owner"
                class="secondary-button text-rose-700 dark:text-rose-400"
                type="button"
                :disabled="locked"
                @click="removeGroup"
              >
                Delete group</button
              ><button
                v-else
                class="secondary-button text-rose-700 dark:text-rose-400"
                type="button"
                :disabled="locked"
                @click="leave"
              >
                Leave group
              </button>
            </div>
          </section>
          <section
            v-if="groups.inbox.invitations.length || groups.inbox.requests.length"
            aria-labelledby="group-inbox-heading"
            class="rounded-lg border border-slate-200 p-5 dark:border-slate-800"
          >
            <h2
              id="group-inbox-heading"
              class="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Your invitations and requests
            </h2>
            <ul class="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
              <li
                v-for="invitation in groups.inbox.invitations"
                :key="invitation.id"
                class="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <span class="min-w-0 break-words text-sm font-medium [overflow-wrap:anywhere]">{{
                  invitation.group_name
                }}</span>
                <div class="flex flex-wrap gap-2">
                  <button
                    class="secondary-button"
                    type="button"
                    :disabled="locked"
                    @click="reference = { invitation_id: invitation.id }"
                  >
                    Review invitation</button
                  ><button
                    class="secondary-button"
                    type="button"
                    :disabled="locked"
                    @click="declineInvitation(invitation.id, invitation.version)"
                  >
                    Decline invitation
                  </button>
                </div>
              </li>
              <li
                v-for="request in groups.inbox.requests"
                :key="request.id"
                class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <span class="min-w-0 break-words font-medium [overflow-wrap:anywhere]">{{
                  request.group_name
                }}</span
                ><span
                  class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium"
                  :class="
                    request.state === 'pending'
                      ? 'border-amber-300 text-amber-800 dark:border-amber-800 dark:text-amber-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                  "
                  >{{
                    request.state === 'pending'
                      ? 'Awaiting approval'
                      : request.state === 'denied'
                        ? 'Request declined'
                        : 'Invitation closed'
                  }}</span
                >
              </li>
            </ul>
          </section>
          <GroupJoinPanel :reference="reference" />
        </div>
      </div>
    </template>
  </div>
</template>

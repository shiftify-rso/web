<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import { api } from '#lib/api.js';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { CreateEmployeeMutation } from '#lib/graphql/operations.js';
	import { toUiError } from '#lib/graphql/errors.js';
	import {
		ROLE_OPTIONS,
		SENIORITY_OPTIONS,
		emptyForm,
		validateEmployee,
		type FormErrors
	} from '#lib/employees/employee.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';

	const isAdmin = $derived(auth.claims.roles.includes('admin'));

	let form = $state(emptyForm());
	let errors = $state<FormErrors>({});
	let formError = $state<string | null>(null);
	let submitting = $state(false);
	// One key per form: a retried submit (e.g. after a network error) creates the employee once.
	let idempotencyKey = crypto.randomUUID();

	const roleHint = $derived(ROLE_OPTIONS.find((o) => o.value === form.role)?.hint);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		formError = null;
		const checked = validateEmployee(form);
		if (!checked.ok) {
			errors = checked.errors;
			return;
		}
		errors = {};
		submitting = true;
		const result = await api()
			.mutation(CreateEmployeeMutation, { input: { ...checked.input, idempotencyKey } })
			.toPromise();
		submitting = false;

		if (result.data) {
			idempotencyKey = crypto.randomUUID();
			await goto(
				resolve(`/employees?created=${encodeURIComponent(result.data.createEmployee.id)}`)
			);
			return;
		}
		const ui = result.error
			? toUiError(result.error)
			: { kind: 'server' as const, message: 'Empty response.', fields: {} };
		errors = ui.fields;
		if (Object.keys(ui.fields).length === 0) formError = ui.message;
	}

	const fieldErrors = (key: keyof FormErrors) => (errors[key] ? [{ message: errors[key] }] : []);
</script>

<svelte:head><title>Add employee · Shiftify</title></svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-6">
	<div>
		<Button href={resolve('/employees')} variant="ghost" size="sm" class="mb-2 -ml-2">
			<ArrowLeftIcon />
			Employees
		</Button>
		<h1 class="text-2xl font-semibold tracking-tight">Add employee</h1>
		<p class="text-muted-foreground">
			The new employee gets an email invitation to sign in once they're added.
		</p>
	</div>

	{#if !isAdmin}
		<Alert.Root variant="destructive">
			<CircleAlertIcon />
			<Alert.Title>Only admins can add employees</Alert.Title>
			<Alert.Description>Ask an admin of your organization to add this person.</Alert.Description>
		</Alert.Root>
	{:else}
		<Card.Root>
			<form onsubmit={submit} novalidate>
				<Card.Content>
					<Field.Group>
						{#if formError}
							<Alert.Root variant="destructive">
								<CircleAlertIcon />
								<Alert.Title>Couldn't add the employee</Alert.Title>
								<Alert.Description>{formError}</Alert.Description>
							</Alert.Root>
						{/if}

						<Field.Field data-invalid={errors.name ? true : undefined}>
							<Field.Label for="name">Full name</Field.Label>
							<Input
								id="name"
								name="name"
								autocomplete="off"
								bind:value={form.name}
								aria-invalid={errors.name ? true : undefined}
							/>
							<Field.Error errors={fieldErrors('name')} />
						</Field.Field>

						<Field.Field data-invalid={errors.email ? true : undefined}>
							<Field.Label for="email">Email</Field.Label>
							<Input
								id="email"
								name="email"
								type="email"
								autocomplete="off"
								bind:value={form.email}
								aria-invalid={errors.email ? true : undefined}
							/>
							<Field.Description>Their login and invitation go to this address.</Field.Description>
							<Field.Error errors={fieldErrors('email')} />
						</Field.Field>

						<div class="grid gap-6 sm:grid-cols-2">
							<Field.Field>
								<Field.Label for="role">Role</Field.Label>
								<NativeSelect.Root id="role" name="role" bind:value={form.role} class="w-full">
									{#each ROLE_OPTIONS as option (option.value)}
										<NativeSelect.Option value={option.value}>{option.label}</NativeSelect.Option>
									{/each}
								</NativeSelect.Root>
								<Field.Description>{roleHint}</Field.Description>
							</Field.Field>

							<Field.Field>
								<Field.Label for="seniority">Seniority</Field.Label>
								<NativeSelect.Root
									id="seniority"
									name="seniority"
									bind:value={form.seniority}
									class="w-full"
								>
									{#each SENIORITY_OPTIONS as option (option.value)}
										<NativeSelect.Option value={option.value}>{option.label}</NativeSelect.Option>
									{/each}
								</NativeSelect.Root>
								<Field.Description>Used by seniority rules on shifts.</Field.Description>
							</Field.Field>
						</div>

						<Field.Field data-invalid={errors.contractHoursPerWeek ? true : undefined}>
							<Field.Label for="hours">Contract hours per week</Field.Label>
							<Input
								id="hours"
								name="contractHoursPerWeek"
								inputmode="decimal"
								class="w-32"
								bind:value={form.contractHoursPerWeek}
								aria-invalid={errors.contractHoursPerWeek ? true : undefined}
							/>
							<Field.Error errors={fieldErrors('contractHoursPerWeek')} />
						</Field.Field>
					</Field.Group>
				</Card.Content>
				<Card.Footer class="mt-6 flex justify-end gap-2">
					<Button href={resolve('/employees')} variant="outline">Cancel</Button>
					<Button type="submit" disabled={submitting}>
						{#if submitting}<Spinner />{/if}
						Add employee
					</Button>
				</Card.Footer>
			</form>
		</Card.Root>
	{/if}
</div>

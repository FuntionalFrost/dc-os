<script lang="ts">
	import type { Question } from '#lib/data/comptia-questions.js';
	import { compTiaQuestions } from '#lib/data/comptia-questions.js';
	import {
		Award,
		Bookmark,
		BookmarkCheck,
		BookOpen,
		BrainCircuit,
		CircleCheck,
		CircleX,
		ListChecks,
		RefreshCw,
		Timer
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import { Kbd, Progress, useShortcuts } from 'yaxa-svelte';
	import { siteConfig } from '../../site.config';

	// System States (Svelte 5 Runes)
	let quizMode = $state<'STUDY' | 'EXAM'>('STUDY');
	let selectedCategory = $state<string>('All');
	let shuffleSeed = $state(0);

	let currentQuestionIndex = $state(0);
	let userAnswers = $state<Record<string, number>>({}); // Map of question.id -> chosen option index
	let flaggedQuestions = $state<Record<string, boolean>>({}); // Map of question.id -> is flagged
	let checkedAnswers = $state<Record<string, boolean>>({}); // In study mode, track which questions have been checked/submitted

	let quizCompleted = $state(false);

	// Timer States (Type-safe for browser runtime)
	let timeRemaining = $state(900); // 15 minutes for Exam Mode

	// Svelte 5 pure derived filters (shuffled when shuffleSeed > 0)
	let filteredQuestions = $derived.by(() => {
		const base =
			selectedCategory === 'All'
				? [...compTiaQuestions]
				: compTiaQuestions.filter((q) => q.category === selectedCategory);
		if (shuffleSeed === 0) return base;
		// Deterministic Fisher-Yates shuffle seeded per reset/shuffle action
		let seed = shuffleSeed;
		for (let i = base.length - 1; i > 0; i--) {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			const j = seed % (i + 1);
			[base[i], base[j]] = [base[j], base[i]];
		}
		return base;
	});

	let activeQuestion: Question = $derived(
		filteredQuestions[currentQuestionIndex] || filteredQuestions[0] || compTiaQuestions[0]
	);

	let activeUserSelection = $derived(userAnswers[activeQuestion.id] ?? null);
	let isCurrentQuestionFlagged = $derived(!!flaggedQuestions[activeQuestion.id]);
	let isCurrentQuestionChecked = $derived(!!checkedAnswers[activeQuestion.id]);

	// Exam Score calculation
	let finalScore = $derived.by(() => {
		let matches = 0;
		filteredQuestions.forEach((q) => {
			if (userAnswers[q.id] === q.correctAnswer) {
				matches++;
			}
		});
		return matches;
	});

	let scorePercentage = $derived.by(() => {
		if (filteredQuestions.length === 0) return 0;
		return Math.round((finalScore / filteredQuestions.length) * 100);
	});

	// Handle mode transitions and timer cleanup with Svelte 5 runes
	$effect(() => {
		if (quizMode === 'EXAM' && !quizCompleted) {
			const interval = setInterval(() => {
				if (timeRemaining > 0) {
					timeRemaining--;
				} else {
					quizCompleted = true;
				}
			}, 1000);
			return () => {
				clearInterval(interval);
			};
		}
	});

	// Actions
	function selectOption(index: number) {
		if (quizCompleted) return;
		if (quizMode === 'STUDY' && isCurrentQuestionChecked) return; // Lock options after submitting in Study Mode
		userAnswers[activeQuestion.id] = index;
	}

	function toggleFlag() {
		flaggedQuestions[activeQuestion.id] = !flaggedQuestions[activeQuestion.id];
	}

	function checkAnswerInStudyMode() {
		if (activeUserSelection === null) return;
		checkedAnswers[activeQuestion.id] = true;
	}

	function nextQuestion() {
		if (currentQuestionIndex + 1 < filteredQuestions.length) {
			currentQuestionIndex++;
		}
	}

	function prevQuestion() {
		if (currentQuestionIndex > 0) {
			currentQuestionIndex--;
		}
	}

	function submitFinalExam() {
		quizCompleted = true;
	}

	function resetQuiz() {
		userAnswers = {};
		flaggedQuestions = {};
		checkedAnswers = {};
		currentQuestionIndex = 0;
		quizCompleted = false;
		timeRemaining = 900;
		shuffleSeed = Math.floor(Math.random() * 0xffffffff) + 1;
	}

	useShortcuts({
		'1': () => selectOption(0),
		'2': () => selectOption(1),
		'3': () => selectOption(2),
		'4': () => selectOption(3),
		f: () => toggleFlag(),
		arrowright: () => nextQuestion(),
		arrowleft: () => prevQuestion(),
		enter: () => {
			if (quizMode === 'STUDY') {
				if (!isCurrentQuestionChecked && activeUserSelection !== null) {
					checkAnswerInStudyMode();
				} else if (isCurrentQuestionChecked) {
					nextQuestion();
				}
			}
		}
	});

	// Formatting helpers
	let formattedTime = $derived.by(() => {
		const mins = Math.floor(timeRemaining / 60);
		const secs = timeRemaining % 60;
		return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
	});

	function getCategoryStyle(cat: string) {
		switch (cat.toLowerCase()) {
			case 'fiber':
				return 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300';
			case 'linux':
				return 'border-amber-400/50 bg-amber-500/20 text-amber-300';
			case 'networking':
				return 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300';
			case 'hardware':
				return 'border-purple-400/50 bg-purple-500/20 text-purple-300';
			default:
				return 'border-primary/50 bg-primary/20 text-primary';
		}
	}

	const quizStructuredData = {
		'@context': 'https://schema.org',
		'@type': 'Quiz',
		name: `CompTIA Exam Simulator // ${siteConfig.name}`,
		description:
			'CompTIA A+, Network+, Server+, and Linux+ practice exam simulator with study mode and 15-minute timed exam mode.',
		about: {
			'@type': 'Thing',
			name: 'Data Center & Systems Administration Certification Training'
		},
		educationalLevel: 'Beginner to Advanced',
		provider: {
			'@type': 'Organization',
			name: siteConfig.name,
			url: siteConfig.url
		}
	};
</script>

<SEO
	title="CompTIA Exam Simulator (A+, Network+, Server+, Linux+)"
	description="Certification practice exam bank covering CompTIA A+, Network+ (N10-009), Server+ (SK0-005), and Linux+ (XK0-005) with study verification and timed test modes."
	path="/quiz"
	keywords={[
		'comptia exam simulator online',
		'comptia server+ sk0-005 practice test',
		'comptia network+ n10-009 practice questions',
		'comptia linux+ xk0-005 study mode',
		'data center certification practice',
		'hardware troubleshooting questions',
		'free comptia quiz online'
	]}
	structuredData={quizStructuredData}
/>

<div class="space-y-6 font-mono">
	<PageHeader
		title="🧠 EXAM_SIM // COMPTIA_TRAINING"
		description="Cert prep for CompTIA A+, Network+, Server+, and Linux+."
	>
		{#snippet actions()}
			<div
				class="flex justify-center gap-1.5 self-stretch rounded-lg border border-base-300 bg-base-200 p-0.5 sm:self-auto"
			>
				<button
					onclick={() => {
						quizMode = 'STUDY';
						resetQuiz();
					}}
					class="btn h-7 rounded-md px-3 text-[10px] font-bold transition-all {quizMode === 'STUDY'
						? 'btn-primary text-primary-content'
						: 'btn-ghost'}"
				>
					<BookOpen class="mr-1 h-3.5 w-3.5" /> STUDY
				</button>
				<button
					onclick={() => {
						quizMode = 'EXAM';
						resetQuiz();
					}}
					class="btn h-7 rounded-md px-3 text-[10px] font-bold transition-all {quizMode === 'EXAM'
						? 'btn-primary text-primary-content'
						: 'btn-ghost'}"
				>
					<Timer class="mr-1 h-3.5 w-3.5" /> EXAM
				</button>
			</div>
		{/snippet}
	</PageHeader>

	{#if !quizCompleted && quizMode === 'STUDY'}
		<div
			class="flex flex-wrap items-center gap-1.5 rounded-xl border border-base-200 bg-base-100 p-2.5 text-xs"
		>
			<span class="px-1 text-[10px] font-bold text-neutral-content/70 uppercase">Scope:</span>
			{#each ['All', 'Hardware', 'Linux', 'Networking', 'Fiber'] as category (category)}
				{@const isActive = selectedCategory === category}
				{@const catClass =
					category === 'All'
						? 'btn-primary text-primary-content shadow-xs'
						: getCategoryStyle(category)}
				<button
					class="btn btn-xs rounded-md transition-all {isActive
						? `${catClass} font-bold shadow-xs`
						: 'btn-ghost border border-base-300 bg-base-200 hover:border-primary/50'}"
					onclick={() => {
						selectedCategory = category;
						resetQuiz();
					}}
				>
					{category}
				</button>
			{/each}
		</div>
	{/if}

	<div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
		<div class="space-y-4 lg:col-span-8">
			{#if quizCompleted}
				<div class="card border border-base-200 bg-base-100 py-8 text-center shadow-md">
					<div class="card-body items-center p-6">
						<Award class="mb-2 h-12 w-12 text-primary" />
						<h2 class="text-xl font-black tracking-widest text-primary uppercase">
							SESSION COMPLETED
						</h2>

						<div
							class="my-4 flex w-full max-w-xs rounded-xl border border-base-300 bg-base-200 shadow"
						>
							<div class="flex-1 p-4">
								<div class="text-[10px] tracking-wider text-neutral-content uppercase">
									Accumulated Score
								</div>
								<div class="text-2xl font-bold text-primary">
									{finalScore} / {filteredQuestions.length}
								</div>
								<div class="mt-1 text-[9px] font-bold text-neutral-content/70">
									{#if scorePercentage >= 80}
										<span class="text-success">🟩 PASS BOUND ACCREDITED ({scorePercentage}%)</span>
									{:else}
										<span class="text-error">🟥 RETRY RECOMMENDED ({scorePercentage}%)</span>
									{/if}
								</div>
							</div>
						</div>

						{#if quizMode === 'EXAM'}
							<div
								class="mt-2 max-h-96 w-full space-y-2.5 overflow-y-auto border-t border-base-200 pt-4 text-left"
							>
								<h3 class="text-xs font-bold text-neutral-content uppercase">
									Session Review Panel:
								</h3>
								{#each filteredQuestions as q, idx (q.id)}
									{@const answeredIdx = userAnswers[q.id]}
									{@const isCorrect = answeredIdx === q.correctAnswer}
									<div
										class="space-y-1.5 rounded-lg border border-base-300 bg-base-200 p-3 text-xs"
									>
										<div class="flex items-start justify-between gap-2">
											<p class="font-bold text-base-content">
												Q{idx + 1}: {q.scenario}
											</p>
											{#if isCorrect}
												<span class="badge badge-sm badge-success shrink-0 text-[10px] font-bold"
													>CORRECT</span
												>
											{:else}
												<span class="badge badge-sm badge-error shrink-0 text-[10px] font-bold"
													>MISS</span
												>
											{/if}
										</div>
										<p class="text-[11px] text-neutral-content">
											Your answer: <span
												class={isCorrect ? 'font-bold text-success' : 'font-bold text-error'}
											>
												{answeredIdx !== undefined ? q.options[answeredIdx] : 'Unanswered'}
											</span>
										</p>
										{#if !isCorrect}
											<p class="text-[11px] text-neutral-content">
												Correct answer: <span class="font-bold text-success"
													>{q.options[q.correctAnswer]}</span
												>
											</p>
										{/if}
										<p
											class="rounded border border-base-300 bg-base-100/70 p-2 text-[11px] leading-relaxed text-neutral-content/90"
										>
											{q.explanation}
										</p>
									</div>
								{/each}
							</div>
						{/if}

						<button
							class="btn btn-primary btn-sm mt-6 font-mono tracking-widest"
							onclick={resetQuiz}
						>
							<RefreshCw class="mr-1 h-4 w-4" /> REBOOT EVALUATION ENGINE
						</button>
					</div>
				</div>
			{:else}
				<div class="card border border-base-200 bg-base-100 shadow-md">
					<div class="card-body p-4">
						<!-- Question Progress Bar -->
						<div class="mb-2 space-y-1">
							<div
								class="flex items-center justify-between text-[10px] font-bold text-neutral-content/70"
							>
								<span>PROGRESS: {currentQuestionIndex + 1} / {filteredQuestions.length}</span>
								<span
									>{Math.round(
										((currentQuestionIndex + 1) / filteredQuestions.length) * 100
									)}%</span
								>
							</div>
							<Progress
								value={currentQuestionIndex + 1}
								max={filteredQuestions.length}
								size="xs"
								color="primary"
							/>
						</div>

						<div class="mb-4 flex items-center justify-between border-b border-base-200 pb-2">
							<div class="flex items-center gap-2">
								<span
									class="rounded-md border px-2.5 py-0.5 text-xs font-black uppercase shadow-xs {getCategoryStyle(
										activeQuestion.category
									)}"
								>
									{activeQuestion.category}
								</span>
								{#if quizMode === 'EXAM'}
									<span
										class="badge badge-outline badge-sm flex items-center gap-1 border-primary/40 text-[10px] font-bold text-primary"
									>
										<Timer class="h-3 w-3" />
										{formattedTime}
									</span>
								{/if}
							</div>

							<button
								onclick={toggleFlag}
								class="btn btn-ghost btn-xs gap-1.5 font-mono text-[10px]"
								aria-label="Flag Question"
							>
								{#if isCurrentQuestionFlagged}
									<BookmarkCheck class="h-4 w-4 text-warning" />
									<span class="font-bold text-warning">FLAGGED</span>
								{:else}
									<Bookmark class="h-4 w-4 opacity-55" />
									<span>FLAG</span>
								{/if}
								<Kbd size="xs">F</Kbd>
							</button>
						</div>

						<div class="mb-5 rounded-xl border border-base-300 bg-base-200/50 p-3.5">
							<p class="text-xs leading-relaxed font-bold text-base-content md:text-sm">
								{activeQuestion.scenario}
							</p>
						</div>

						<div class="space-y-2.5">
							{#each activeQuestion.options as option, idx (idx)}
								{@const isSelected = activeUserSelection === idx}
								{@const isCorrectAns = idx === activeQuestion.correctAnswer}
								{@const showCheckedCorrect = isCurrentQuestionChecked && isCorrectAns}
								{@const showCheckedIncorrect =
									isCurrentQuestionChecked && isSelected && !isCorrectAns}

								<button
									class="flex w-full items-center justify-between rounded-xl border p-3.5 text-left font-mono text-xs transition-all
									{isSelected && !isCurrentQuestionChecked
										? 'border-primary bg-primary/15 font-bold text-primary shadow-sm ring-1 ring-primary'
										: !isCurrentQuestionChecked
											? 'border-base-300 bg-base-200/60 hover:border-primary/50 hover:bg-base-200'
											: 'border-base-300 bg-base-200/40'} 
									{showCheckedCorrect
										? 'border-success/80 bg-success/20 font-bold text-success ring-1 ring-success'
										: ''}
									{showCheckedIncorrect ? 'border-error/80 bg-error/20 font-bold text-error ring-1 ring-error' : ''}"
									onclick={() => selectOption(idx)}
									disabled={quizMode === 'STUDY' && isCurrentQuestionChecked}
								>
									<span class="flex items-center gap-3">
										<span
											class="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-base-300 bg-base-300/80 text-[11px] font-black text-accent shadow-xs"
										>
											{idx + 1}
										</span>
										<span class="leading-relaxed">{option}</span>
									</span>
									{#if showCheckedCorrect}
										<CircleCheck class="ml-2 h-5 w-5 shrink-0 text-success" />
									{:else if showCheckedIncorrect}
										<CircleX class="ml-2 h-5 w-5 shrink-0 text-error" />
									{/if}
								</button>
							{/each}
						</div>

						<div class="mt-6 flex items-center justify-between gap-2 border-t border-base-200 pt-3">
							<div class="flex gap-1.5">
								<button
									class="btn btn-outline btn-xs border-base-300 font-mono"
									onclick={prevQuestion}
									disabled={currentQuestionIndex === 0}
								>
									&lt; BACK
								</button>
								<button
									class="btn btn-outline btn-xs border-base-300 font-mono"
									onclick={nextQuestion}
									disabled={currentQuestionIndex + 1 === filteredQuestions.length}
								>
									NEXT &gt;
								</button>
							</div>

							<div>
								{#if quizMode === 'STUDY'}
									{#if !isCurrentQuestionChecked}
										<button
											class="btn btn-accent btn-xs gap-1.5 tracking-wider"
											onclick={checkAnswerInStudyMode}
											disabled={activeUserSelection === null}
										>
											<span>CHECK ANSWER</span>
											<Kbd size="xs">↵</Kbd>
										</button>
									{:else}
										<button
											class="btn btn-neutral btn-xs gap-1.5 tracking-wider"
											onclick={nextQuestion}
											disabled={currentQuestionIndex + 1 === filteredQuestions.length}
										>
											<span>CONTINUE</span>
											<Kbd size="xs">→</Kbd>
										</button>
									{/if}
								{/if}
							</div>
						</div>
					</div>
				</div>

				{#if quizMode === 'STUDY' && isCurrentQuestionChecked}
					<div
						class="alert alert-info flex items-start gap-2 rounded-xl border-info/15 bg-info/5 p-3 font-mono text-xs text-info"
					>
						<BrainCircuit class="mt-0.5 h-5 w-5 shrink-0" />
						<div>
							<h4 class="text-[10px] font-bold tracking-wider text-accent uppercase">
								Analysis & Context
							</h4>
							<p class="mt-1 text-[11px] leading-relaxed text-base-content/95">
								{activeQuestion.explanation}
							</p>
						</div>
					</div>
				{/if}
			{/if}
		</div>

		<div class="space-y-4 lg:col-span-4">
			<div class="card border border-base-200 bg-base-100 shadow-md">
				<div class="card-body p-4">
					<h2
						class="card-title flex items-center gap-1.5 text-xs font-black text-neutral-content/70 uppercase"
					>
						<ListChecks class="h-4 w-4" /> Exam Monitor Board
					</h2>

					<div class="my-3 grid grid-cols-5 gap-1.5">
						{#each filteredQuestions as q, idx (q.id)}
							{@const isAnswered = userAnswers[q.id] !== undefined}
							{@const isFlagged = flaggedQuestions[q.id]}
							{@const isActive = currentQuestionIndex === idx}
							{@const isChecked = checkedAnswers[q.id]}
							{@const isCorrect = userAnswers[q.id] === q.correctAnswer}

							<button
								onclick={() => {
									currentQuestionIndex = idx;
								}}
								class="btn btn-xs h-8 rounded border p-0 font-mono text-[10px] font-bold transition-all
                {isActive ? 'ring-2 ring-primary ring-offset-1' : ''}
                {quizMode === 'STUDY' && isChecked
									? isCorrect
										? 'border-success bg-success/20 text-success'
										: 'border-error bg-error/20 text-error'
									: ''}
                {quizMode === 'EXAM' && isAnswered && !isFlagged
									? 'border-primary bg-primary/20 text-primary'
									: ''}
                {isFlagged ? 'border-warning bg-warning/20 text-warning' : ''}
                {!isAnswered && !isFlagged && !isActive ? 'border-base-300 bg-base-200' : ''}"
							>
								{idx + 1}
							</button>
						{/each}
					</div>

					<div
						class="space-y-1.5 border-t border-base-200 pt-2.5 text-[10px] font-bold text-neutral-content"
					>
						<div class="flex justify-between">
							<span>ACTIVE CATEGORY:</span>
							<span class="text-primary uppercase">{selectedCategory}</span>
						</div>
						<div class="flex justify-between">
							<span>QUESTIONS:</span>
							<span>{filteredQuestions.length} Total</span>
						</div>
						<div class="flex justify-between">
							<span>BOOKMARKED / FLAGGED:</span>
							<span class="text-warning"
								>{Object.values(flaggedQuestions).filter(Boolean).length}</span
							>
						</div>
						<div class="flex justify-between">
							<span>UNANSWERED:</span>
							<span>{filteredQuestions.length - Object.keys(userAnswers).length} remaining</span>
						</div>
					</div>

					{#if quizMode === 'EXAM' && !quizCompleted}
						<button
							onclick={submitFinalExam}
							class="btn btn-outline btn-error btn-sm mt-3 w-full font-mono text-xs uppercase"
						>
							SUBMIT COMPLETED EXAM
						</button>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>

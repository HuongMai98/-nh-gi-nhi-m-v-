<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep mockup evaluations in the root EvaluationProvider's React state so newly created records remain available across list and detail navigation without persistent storage or server mutations.
- Keep the creation form in CreateEvaluationDialog and reuse the shared design-system controls to preserve the existing vOffice presentation.
- Prebundle the creation form's Radix and variant dependencies in Vite so late optimization does not replace the browser's React dependency graph during editing.

import { type SubmitEvent, useEffect, useRef, useState } from "react";
import ConfirmationModal from "../../components/ConfirmationModal";
import HistoryShowCardSkeleton from "../../components/history/HistoryShowCardSkeleton";
import LoadingState from "../../components/LoadingState";
import PlaylistModal from "../../components/playlists/PlaylistModal";
import modalStyles from "../../components/playlists/PlaylistModal.module.css";
import PlaylistShowCard from "../../components/playlists/PlaylistShowCard";
import { usePlaylists } from "../../components/playlists/usePlaylists";
import SearchBar from "../../components/search/SearchBar";
import { useSearchQuery } from "../../components/search/useSearchQuery";
import { useStores } from "../../stores";
import { getBasePath } from "../../utils/get-base-path";
import styles from "./PlaylistPage.module.css";
import { usePlaylistShows } from "./usePlaylistShows";

// Keep the ref stable so playback rerenders don't refocus the title field.
function focusTitle(input: HTMLTextAreaElement | null) {
	input?.focus();
}

function PlaylistShowsSkeleton() {
	return (
		<section
			className={styles["shows-grid"]}
			aria-label="Loading playlist shows"
			aria-busy="true"
		>
			{[0, 1, 2, 3].map((slot) => (
				<HistoryShowCardSkeleton key={slot} />
			))}
		</section>
	);
}

export default function PlaylistPage() {
	const { playlists, status } = usePlaylists();
	const { playlistStore, showStore } = useStores();
	const editModal = useRef<HTMLDialogElement>(null);
	const removeModal = useRef<HTMLDialogElement>(null);
	const [removingShowId, setRemovingShowId] = useState<number>();
	const [removing, setRemoving] = useState(false);
	const [removeError, setRemoveError] = useState<string>();
	const removePending = useRef(false);
	const [draftTitle, setDraftTitle] = useState<string>();
	const [saving, setSaving] = useState(false);
	const [renameError, setRenameError] = useState<string>();
	const pending = useRef(false);
	const renameButton = useRef<HTMLButtonElement>(null);
	function cancelRename() {
		if (pending.current) {
			return;
		}
		setDraftTitle(undefined);
		setRenameError(undefined);
		editModal.current?.close();
		requestAnimationFrame(() => renameButton.current?.focus());
	}
	const deleteModal = useRef<HTMLDialogElement>(null);
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string>();
	const deletePending = useRef(false);
	const modal = useRef<HTMLDialogElement>(null);
	const [editingShowId, setEditingShowId] = useState<number>();
	useEffect(() => {
		if (editingShowId !== undefined) {
			modal.current?.showModal();
		}
	}, [editingShowId]);
	const [playlistId, setPlaylistId] = useState("");
	const [query, setQuery] = useSearchQuery(`playlist:${playlistId}`);

	useEffect(() => {
		setPlaylistId(new URLSearchParams(window.location.search).get("id") ?? "");
	}, []);
	const playlist = playlists.find((item) => item.id === playlistId);

	const {
		shows,
		tags,
		status: showStatus,
		retry,
	} = usePlaylistShows(playlist?.shows ?? [], query); // search happens in here

	async function rename(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		if (pending.current || !playlist || !draftTitle?.trim()) {
			return;
		}
		pending.current = true;
		setSaving(true);
		setRenameError(undefined);
		try {
			await playlistStore.rename({
				playlistId: playlist.id,
				title: draftTitle,
			});
			setDraftTitle(undefined);
			editModal.current?.close();
			requestAnimationFrame(() => renameButton.current?.focus());
		} catch {
			setRenameError("Could not rename playlist. Please try again.");
		} finally {
			pending.current = false;
			setSaving(false);
		}
	}
	async function deletePlaylist() {
		if (deletePending.current || !playlist || playlist.type !== "user") {
			return;
		}
		deletePending.current = true;
		setDeleting(true);
		setDeleteError(undefined);
		try {
			await playlistStore.delete({ playlistId: playlist.id });
		} catch {
			setDeleteError("Could not delete playlist. Please try again.");
			return;
		} finally {
			deletePending.current = false;
			setDeleting(false);
		}
		deleteModal.current?.close();
		const { navigate } = await import("astro:transitions/client");
		await navigate(`${getBasePath()}/history`);
	}

	async function removeShow() {
		if (removePending.current || !playlist || removingShowId === undefined) {
			return;
		}
		removePending.current = true;
		setRemoving(true);
		setRemoveError(undefined);
		try {
			await playlistStore.removeShow({
				playlistId: playlist.id,
				showId: removingShowId,
			});
			removeModal.current?.close();
		} catch {
			setRemoveError("Could not remove show. Please try again.");
		} finally {
			removePending.current = false;
			setRemoving(false);
		}
	}

	return (
		<div>
			<div data-scroll-reveal data-playlist-header>
				<div data-scroll-reveal-strip>
					<div className={styles["header-inset"]}>
						<div className={styles["title-flex"]}>
							<h1>{playlist?.title ?? "Playlist"}</h1>
							{playlist && (
								<button
									ref={renameButton}
									type="button"
									className="button-primary"
									aria-label="Edit playlist"
									onClick={() => {
										setDraftTitle(playlist.title);
										editModal.current?.showModal();
									}}
								>
									Edit
								</button>
							)}
						</div>
						<p className={styles["disclaimer"]}>
							Playlists are stored locally on this device.
						</p>
					</div>
				</div>
			</div>
			{(status === "loading" || playlist) && (
				<SearchBar value={query} onChange={setQuery} />
			)}
			{status === "loading" ? (
				<PlaylistShowsSkeleton />
			) : (
				<LoadingState
					status={status}
					loading={null}
					error="Could not load playlists. Reload the page to retry."
				>
					{playlist ? (
						showStatus === "loading" ? (
							<PlaylistShowsSkeleton />
						) : (
							<LoadingState
								status={showStatus}
								loading={null}
								error={
									<>
										Could not load shows.{" "}
										<button type="button" onClick={retry}>
											Retry
										</button>
									</>
								}
							>
								{shows.length === 0 ? (
									<p>
										{playlist.shows.length === 0
											? "No shows in this playlist."
											: "No shows found."}
									</p>
								) : (
									<section
										className={styles["shows-grid"]}
										aria-label="Playlist shows"
									>
										{shows.map(({ entry, show, record }) =>
											show ? (
												<PlaylistShowCard
													key={entry.showId}
													show={show}
													tags={tags}
													record={record}
													onEdit={() => {
														if (editingShowId === show.id) {
															modal.current?.showModal();
														} else {
															setEditingShowId(show.id);
														}
													}}
													entry={entry}
												/>
											) : (
												<div key={entry.showId}>
													Show unavailable — Show ID: {entry.showId}
												</div>
											),
										)}
									</section>
								)}
							</LoadingState>
						)
					) : (
						<p>
							{playlistId
								? "Playlist not found in this browser."
								: "Choose a playlist from History."}
						</p>
					)}
				</LoadingState>
			)}
			{playlist && (
				<dialog
					ref={editModal}
					className={modalStyles["modal"]}
					aria-label="Edit Playlist"
					onCancel={(event) => {
						if (pending.current) {
							event.preventDefault();
						}
					}}
					onClose={() => {
						setDraftTitle(undefined);
						setRenameError(undefined);
					}}
				>
					<div className={modalStyles["header"]}>
						<h1>Edit Playlist</h1>
						<button
							type="button"
							aria-label="Close edit playlist"
							disabled={saving}
							onClick={cancelRename}
						>
							×
						</button>
					</div>
					{playlist.type === "user" && (
						<form onSubmit={rename} aria-busy={saving}>
							<label>
								Playlist title
								<textarea
									aria-label="Playlist title"
									ref={focusTitle}
									rows={2}
									required
									disabled={saving}
									value={draftTitle ?? playlist.title}
									onChange={(event) => {
										setDraftTitle(event.currentTarget.value);
										setRenameError(undefined);
									}}
									onKeyDown={(event) => {
										if (
											event.key === "Enter" &&
											!event.nativeEvent.isComposing
										) {
											event.preventDefault();
											event.currentTarget.form?.requestSubmit();
										}
									}}
								/>
							</label>
							{renameError && <p role="alert">{renameError}</p>}
							<button
								className={`button-primary ${modalStyles["save"]}`}
								type="submit"
								aria-label="Save playlist title"
								disabled={saving || !draftTitle?.trim()}
							>
								{saving ? "Saving..." : "Save title"}
							</button>
						</form>
					)}
					<h2 className={styles["list-heading"]}>Shows</h2>
					<ul
						className={styles["edit-shows"]}
						aria-label="Edit playlist shows"
						tabIndex={0}
					>
						{playlist.shows.map((entry) => {
							const title =
								showStore.get(entry.showId)?.title ??
								`Show unavailable — Show ID: ${entry.showId}`;
							return (
								<li key={entry.showId}>
									<span title={title}>{title}</span>
									<button
										type="button"
										aria-label={`Remove ${title} from playlist`}
										disabled={saving}
										onClick={() => {
											setRemovingShowId(entry.showId);
											removeModal.current?.showModal();
										}}
									>
										×
									</button>
								</li>
							);
						})}
					</ul>
					{playlist.shows.length === 0 && <p>No shows in this playlist.</p>}
					{playlist.type === "user" && (
						<button
							type="button"
							className={`button-primary button-danger ${styles["delete-playlist"]}`}
							aria-label="Delete playlist"
							disabled={saving}
							onClick={() => deleteModal.current?.showModal()}
						>
							Delete playlist
						</button>
					)}
				</dialog>
			)}
			<ConfirmationModal
				ref={removeModal}
				title="Remove show?"
				body={
					<p>
						Remove “
						{removingShowId === undefined
							? ""
							: (showStore.get(removingShowId)?.title ??
								`Show ID: ${removingShowId}`)}
						” from “{playlist?.title}”?
					</p>
				}
				primaryAction={{
					label: removing ? "Removing..." : "Remove show",
					onClick: removeShow,
					destructive: true,
				}}
				cancelLabel="Cancel"
				pending={removing}
				error={removeError}
				onClose={() => {
					setRemovingShowId(undefined);
					setRemoveError(undefined);
				}}
			/>

			<ConfirmationModal
				ref={deleteModal}
				title="Delete playlist?"
				body={
					<p>
						Delete “{playlist?.title}” from this device? This cannot be undone.
					</p>
				}
				primaryAction={{
					label: deleting ? "Deleting..." : "Delete playlist",
					onClick: deletePlaylist,
					destructive: true,
				}}
				cancelLabel="Cancel"
				pending={deleting}
				error={deleteError}
				onClose={() => setDeleteError(undefined)}
			/>

			{editingShowId !== undefined && (
				<PlaylistModal
					key={editingShowId}
					ref={modal}
					showId={editingShowId}
					mode="edit"
				/>
			)}
		</div>
	);
}

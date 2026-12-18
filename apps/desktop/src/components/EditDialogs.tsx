import { Button, Dialog } from './ui';

/** Asked once, before anything can be changed. */
export function TurnOnEditing({ onClose, onYes }: { onClose: () => void; onYes: () => void }) {
  return (
    <Dialog label="Turn on edit mode?" onClose={onClose} className="w-[430px]">
      <div className="p-[26px]">
        <h2 className="text-dialog font-semibold">Turn on edit mode?</h2>
        <p className="mt-2.5 text-muted">
          You can change text files, or put a file of your own in place of any other. The game&apos;s own files stay as
          they are: what you save goes to a folder called mods, next to them.
        </p>
        <p className="mt-2.5 text-muted">The game only uses that folder if you have a mod loader that reads it.</p>
        <div className="flex justify-end gap-2 pt-6">
          <Button className="dialog" onClick={onClose}>
            Cancel
          </Button>
          <Button look="main" className="dialog" autoFocus onClick={onYes}>
            Turn on
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Before leaving with changes that are nowhere yet. */
export function UnsavedChanges({
  count,
  onClose,
  onDiscard,
  onSave,
}: {
  count: number;
  onClose: () => void;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const files = `${count} ${count === 1 ? 'file' : 'files'}`;
  return (
    <Dialog label="Save your changes?" onClose={onClose} className="w-[460px]">
      <div className="p-[26px]">
        <h2 className="text-dialog font-semibold">Save your changes?</h2>
        <p className="mt-2.5 text-muted">
          You changed {files}. If you do not save, {count === 1 ? 'that change is' : 'those changes are'} lost.
        </p>
        <div className="flex gap-2 pt-6">
          <Button className="dialog text-danger" onClick={onDiscard}>
            Do not save
          </Button>
          <Button className="dialog ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button look="main" className="dialog" autoFocus onClick={onSave}>
            Save to mods folder
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

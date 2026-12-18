"use client";

import { useState, type SyntheticEvent } from "react";
import { t } from "@shared/i18n";
import { Button, Input } from "@shared/ui/atoms";
import { FormField } from "@shared/ui/molecules";
import { Modal } from "@shared/ui/organisms";

const EDIT_PROFILE_FORM_ID = "edit-profile-form";

export interface EditProfileModalProps {
  readonly open?: boolean;
  readonly currentName: string;
  readonly organizationName: string;
  readonly roleLabel: string;
  readonly onSave: (nextName: string) => void;
  readonly onClose: () => void;
}

export function EditProfileModal({
  open = true,
  currentName,
  organizationName,
  roleLabel,
  onSave,
  onClose,
}: Readonly<EditProfileModalProps>) {
  const [nameInput, setNameInput] = useState<string>(currentName);
  const trimmedName = nameInput.trim();
  const canSave = trimmedName.length >= 2;

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSave) {
      return;
    }
    onSave(trimmedName);
    onClose();
  }

  const modalFooter = (
    <>
      <Button variant="secondary" size="sm" onClick={onClose}>
        {t("common.cancel")}
      </Button>
      <Button
        type="submit"
        form={EDIT_PROFILE_FORM_ID}
        variant="primary"
        size="sm"
        disabled={!canSave}
      >
        {t("common.save")}
      </Button>
    </>
  );

  return (
    <Modal
      open={open}
      size="sm"
      title={t("profileMenu.editProfileTitle")}
      subtitle={t("profileMenu.editProfileSubtitle")}
      closeLabel={t("common.close")}
      footer={modalFooter}
      onClose={onClose}
    >
      <form
        id={EDIT_PROFILE_FORM_ID}
        className="bw-profile-modal__form"
        onSubmit={handleSubmit}
      >
        <FormField
          id="profile-display-name"
          label={t("profileMenu.displayNameLabel")}
          required
        >
          {(controlProps) => (
            <Input
              {...controlProps}
              placeholder={t("profileMenu.displayNamePlaceholder")}
              minLength={2}
              maxLength={80}
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
            />
          )}
        </FormField>

        <dl className="bw-profile-modal__meta">
          <div className="bw-profile-modal__meta-row">
            <dt>{t("profileMenu.organizationLabel")}</dt>
            <dd>{organizationName}</dd>
          </div>
          <div className="bw-profile-modal__meta-row">
            <dt>{t("profileMenu.roleLabel")}</dt>
            <dd>{roleLabel}</dd>
          </div>
        </dl>
      </form>
    </Modal>
  );
}

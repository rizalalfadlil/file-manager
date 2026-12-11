import React from 'react'
import { Button, Dialog, LoadingIndicator, ScrollArea, TextField } from '../expressive';
import { fsApi } from '../../api/fs';
import { usePreferences } from '../../api/preferences';

export default function Search({ dialogOpen, setDialogOpen, dialogOrigin, dialogTitle, searchQuery, setSearchQuery, searchResults, searching, navigateTo }: { dialogOpen: boolean, setDialogOpen: React.Dispatch<React.SetStateAction<boolean>>, dialogOrigin: any, dialogTitle: string, searchQuery: string, setSearchQuery: React.Dispatch<React.SetStateAction<string>>, searchResults: any[], searching: boolean, navigateTo: (path: string) => void }) {
  const { t } = usePreferences();

  return (
    <Dialog
      maxWidth={1200}
      open={dialogOpen}
      onClose={() => setDialogOpen(false)}
      originRect={dialogOrigin}
      title={dialogTitle}
      actions={
        <Button variant="text" onClick={() => setDialogOpen(false)}>
          {t("Close")}
        </Button>
      }
    >
      <TextField
        label=""
        leadingIcon="search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      <ScrollArea className={`h-[50dvh] overflow-y-auto mt-4 flex flex-col gap-1`}>
        {searching ? (
          <div className="h-[50dvh] mt-auto flex flex-col gap-4 items-center justify-center opacity-70">
            <LoadingIndicator contained/>
            <span>{t("Searching...")}</span>
          </div>
        ) : searchResults.length === 0 ? (
            <div className="h-[50dvh] mt-auto flex flex-col gap-4 items-center justify-center opacity-70">
            <span>
              {searchQuery.trim()
                ? t("No matching items found")
                : t("Type to search in current folder")}
            </span>
          </div>
        ) : (
          searchResults.map((item) => (
            <Button
              key={item.path}
              align="start"
              variant="text"
              className="w-full"
              icon={item.is_dir ? "folder" : "insert_drive_file"}
              onClick={() => {
                setDialogOpen(false);
                if (item.is_dir) {
                  navigateTo(item.path);
                } else {
                  fsApi.openItem(item.path);
                }
              }}
            >
              <span className="flex items-center gap-2 truncate">
                <span>{item.name}</span>
                <span className="text-xs opacity-60 truncate">
                  {item.path}
                </span>
              </span>
            </Button>
          ))
        )}
      </ScrollArea>
    </Dialog>
  )
}

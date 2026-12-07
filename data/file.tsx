export type FileItem = {
  id: string;
  name: string;
  type: string;
  size: number;
  modified: Date;
  thumbnail?: string;
}
export const fileList: FileItem[] = [
    {
      id: "1",
      name: "Documents",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-21T09:30:00"),
    },
    {
      id: "2",
      name: "Downloads",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-20T17:00:00"),
    },
    {
      id: "3",
      name: "Pictures",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-18T12:00:00"),
    },
    {
      id: "4",
      name: "Projects",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-15T12:00:00"),
    },
    {
      id: "5",
      name: "Music",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-10T12:00:00"),
    },
    {
      id: "6",
      name: "Videos",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-08T12:00:00"),
      thumbnail: "https://picsum.photos/200/300",
    },
    {
      id: "7",
      name: "report.pdf",
      type: "document",
      size: 24000000,
      modified: new Date("2025-07-21T10:15:00"),
    },
    {
      id: "8",
      name: "notes.txt",
      type: "text",
      size: 12000,
      modified: new Date("2025-07-21T08:42:00"),
    },
    {
      id: "9",
      name: "budget.xlsx",
      type: "spreadsheet",
      size: 1800,
      modified: new Date("2025-07-20T12:00:00"),
    },
    {
      id: "10",
      name: "presentation.pptx",
      type: "presentation",
      size: 52000000,
      modified: new Date("2025-07-17T12:00:00"),
    },
    {
      id: "11",
      name: "photo.jpg",
      type: "image",
      size: 3100000,
      modified: new Date("2025-07-16T12:00:00"),
      thumbnail: "https://picsum.photos/200/300",
    },
    {
      id: "12",
      name: "video.mp4",
      type: "video",
      size: 128000000,
      modified: new Date("2025-07-14T12:00:00"),
      thumbnail: "https://picsum.photos/200/300",
    },
    {
      id: "13",
      name: "archive.zip",
      type: "archive",
      size: 24600000,
      modified: new Date("2025-07-12T12:00:00"),
    },
    {
      id: "14",
      name: "source-code.zip",
      type: "archive",
      size: 18300000,
      modified: new Date("2025-07-11T12:00:00"),
    },
    {
      id: "15",
      name: "readme.md",
      type: "text",
      size: 800,
      modified: new Date("2025-07-09T12:00:00"),
    },
    {
      id: "16",
      name: "settings.json",
      type: "text",
      size: 4000,
      modified: new Date("2025-07-07T12:00:00"),
    },
    {
      id: "17",
      name: "Backups",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-05T12:00:00"),
    },
    {
      id: "18",
      name: "Shared",
      type: "folder",
      size: 0,
      modified: new Date("2025-07-03T12:00:00"),
    },
    {
      id: "19",
      name: "data.csv",
      type: "text",
      size: 840000,
      modified: new Date("2025-07-02T12:00:00"),
    },
    {
      id: "20",
      name: "invoice.pdf",
      type: "text",
      size: 3200000,
      modified: new Date("2025-06-28T12:00:00"),
    },
  ];
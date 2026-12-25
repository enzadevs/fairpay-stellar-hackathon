"use client";
import { Dashboard } from "@/components/dashboard";
import { Shell } from "@/components/shell";

export const AppPage = ({ id }: { id: number }) => <Shell>{(me) => <Dashboard id={id} me={me} />}</Shell>;

import React from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { BlogProvider } from "./context/BlogContext";
import { AppShell } from "./components/layout/AppShell";
import { SearchModal } from "./components/modals/SearchModal";
import { GitPublishModal } from "./components/modals/GitPublishModal";
import { PvIntroSplash } from "./components/pv/PvIntroSplash";
import { HomePage } from "./pages/HomePage";
import { SectionPage } from "./pages/SectionPage";
import { PostPage } from "./pages/PostPage";
import { SectionManagerPage } from "./pages/SectionManagerPage";
import { EditorPage } from "./pages/EditorPage";

export const App: React.FC = () => {
  return (
    <HashRouter>
      <BlogProvider>
        <PvIntroSplash />
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/s/:slug" element={<SectionPage />} />
            <Route path="/p/:postId" element={<PostPage />} />
            <Route path="/admin/sections" element={<SectionManagerPage />} />
            <Route path="/admin/editor" element={<EditorPage />} />
            <Route path="/admin/editor/:postId" element={<EditorPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
        <SearchModal />
        <GitPublishModal />
      </BlogProvider>
    </HashRouter>
  );
};

export default App;

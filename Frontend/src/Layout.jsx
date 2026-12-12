import { Navbar } from "./navbar.jsx";
import { Outlet } from "react-router-dom";
import { Header } from "./Header.jsx";
import { Footer } from "./Footer.jsx";
import { useState, useEffect } from "react";
import { useTutorial } from "./Auth/useTutorial.js";
import { TutorialOverlay } from "./Auth/TutorialOverlay.jsx";


export function Layout() {
    const [isNavOpen, setIsNavOpen] = useState(false);
    const {
        isActive: tutorialActive,
        currentStep,
        totalSteps,
        currentStepData,
        skipTutorial,
        nextStep,
        completeTutorial
    } = useTutorial();

    const toggleNav = () => {
        setIsNavOpen((prev) => !prev);
    };

    const closeNav = () => {
        setIsNavOpen(false);
    };

    // Lock body scroll while the mobile full-screen drawer is open
    useEffect(() => {
        document.body.classList.toggle("ahful-nav-open", isNavOpen);
        return () => {
            document.body.classList.remove("ahful-nav-open");
        };
    }, [isNavOpen]);

    // Close mobile drawer when resizing up to tablet/desktop
    useEffect(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
            return undefined;
        }
        const mediaQuery = window.matchMedia("(min-width: 768px)");
        const handleMediaChange = (e) => {
            if (e.matches) {
                setIsNavOpen(false);
            }
        };
        if (mediaQuery.matches) {
            setIsNavOpen(false);
        }
        mediaQuery.addEventListener("change", handleMediaChange);
        return () => {
            mediaQuery.removeEventListener("change", handleMediaChange);
        };
    }, []);

    return (
        <>
            <main className="ahful-main">
            <Header onMenuToggle={toggleNav} isMenuOpen={isNavOpen} onNavClick={closeNav} />
            <Navbar isOpen={isNavOpen} onNavClick={closeNav} />
            <div className="ahful-page-content">
                <Outlet />
                {tutorialActive && currentStepData && (
                    <TutorialOverlay
                    step={currentStep}
                    totalSteps={totalSteps}
                    title={currentStepData.title}
                    message={currentStepData.message}
                    highlightSelector={currentStepData.highlightSelector}
                    onNext={nextStep}
                    onSkip={skipTutorial}
                    onComplete={completeTutorial}
                    />
                )}

                <Footer />
            </div>
            </main>
        </>
    )
}

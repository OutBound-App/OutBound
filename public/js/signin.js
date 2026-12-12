const loginForm = document.getElementById("loginForm");
const emailField = document.getElementById("email");
const passwordField = document.getElementById("password");
const errorMessage = document.getElementById("error");
const submitBtn = document.getElementById("submitBtn");

function showError(msg) {
    errorMessage.innerText = msg;
    errorMessage.hidden = false;
}

function hideError() {
    errorMessage.hidden = true;
}

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError();

    try {
        submitBtn.disabled = true;
        const email = validateNonEmptyString(emailField.value, "email");
        const password = validateNonEmptyString(
            passwordField.value,
            "password",
        );

        const res = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content,
            },
            body: JSON.stringify({
                email,
                password,
            }),
        });
        const data = await res.json();

        if (!res.ok) throw data.error || "Something went wrong.";
        window.location.href = "/trips";
    } catch (error) {
        showError(error);
    } finally {
        submitBtn.disabled = false;
    }
});

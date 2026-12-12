const registerForm = document.getElementById("registerForm");
const emailField = document.getElementById("email");
const usernameField = document.getElementById("username");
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

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError();

    try {
        submitBtn.disabled = true;
        const email = validateNonEmptyString(emailField.value, "email");
        const username = checkUsername(usernameField.value);
        const password = validateNonEmptyString(
            passwordField.value,
            "password",
        );

        const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content,
            },
            body: JSON.stringify({
                username,
                email,
                password,
            }),
        });
        const data = await res.json();

        if (!res.ok) throw data.error || "Something went wrong.";
        window.location.href = "/login";
    } catch (error) {
        showError(error);
    } finally {
        submitBtn.disabled = false;
    }
});

{ pkgs ? import <nixpkgs> { config.allowUnfree = true; } }:

pkgs.mkShell {
    buildInputs = with pkgs; [
        nodejs_24
    ];
    packages = with pkgs; [
        mongodb-ce
        mongosh 
    ];
}
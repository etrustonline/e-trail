import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({root:'client', plugins:[tailwindcss()], build:{outDir:'../dist',emptyOutDir:true}, server:{proxy:{'/api':'http://localhost:3000','/blobs':'http://localhost:3000'}}});

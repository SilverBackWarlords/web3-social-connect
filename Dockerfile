FROM nginx:alpine

# Copy pre-built production files directly into Nginx
COPY public /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

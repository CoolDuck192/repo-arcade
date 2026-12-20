FROM ruby:3.3.14-slim-bookworm
WORKDIR /app

RUN apt-get update -yqq && \
    apt-get install -yqq \
	autoconf bison build-essential libssl-dev libyaml-dev libreadline6-dev \
        zlib1g-dev libncurses5-dev libffi-dev libgdbm-dev git libgdbm6 libreadline-dev \
	nginx nodejs dirmngr gnupg apt-transport-https ca-certificates npm imagemagick \
        postgresql postgresql-contrib libpq-dev cron && \
	npm install --global yarn && \
        gem update --system && \
        gem update strscan --default && \
    gem install bundler -v 2.4.12 --no-document

RUN git init && git remote add origin https://github.com/havenweb/haven.git && git fetch --depth 1 origin a04d28ac8c07d4ec4b3b1c6fbb0596dbb5a2346a && git checkout --detach FETCH_HEAD && test "$(git rev-parse HEAD)" = "a04d28ac8c07d4ec4b3b1c6fbb0596dbb5a2346a" && rm -rf .git

# Setting MALLOC_ARENA_MAX to 2 can greatly reduce memory usage
ENV MALLOC_ARENA_MAX="2"
ENV HAVEN_DEPLOY="local"
ENV RAILS_ENV=production
ENV RAILS_SERVE_STATIC_FILES=true

RUN bundle config build.bcrypt --use-system-libraries && \
    bundle config set --local deployment "true" && \
    bundle config set --local without "development test"
RUN bundle install

# Cron to automatically update feeds
RUN cp deploymentscripts/lib/docker/feed-fetch-cron /etc/cron.d/feed-fetch-cron
RUN chmod 0644 /etc/cron.d/feed-fetch-cron
RUN crontab /etc/cron.d/feed-fetch-cron
RUN touch /var/log/cron.log


RUN SECRET_KEY_BASE_DUMMY=1 bin/rails assets:precompile

EXPOSE 3000

CMD ["bash", "./bin/docker-start"]
